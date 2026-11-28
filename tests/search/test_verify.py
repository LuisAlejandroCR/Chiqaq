# test_verify.py: pipeline.verify_search passes on the real index, fails when a figure is altered or an entry is
# missing, fails online when a URL is down (simulated) and still passes with --offline.
import json
import shutil
from pathlib import Path

import pytest

from pipeline import verify_search as vs

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "web" / "public" / "data"


@pytest.fixture
def data(tmp_path):
    for f in DATA.glob("*.json"):
        shutil.copy(f, tmp_path / f.name)
    return tmp_path


def edit(data, fn):
    path = data / "search-index.json"
    idx = json.loads(path.read_text(encoding="utf-8"))
    fn({e["id"]: e for e in idx["entries"]}, idx)
    path.write_text(json.dumps(idx), encoding="utf-8")


def run(data, **kw):
    return vs.verify(data, vs.EXTERNAL, root=ROOT, **kw)


def test_real_index_passes_offline():
    assert vs.verify(DATA, vs.EXTERNAL, online=False) == []


def test_altered_p_fails(data):
    edit(data, lambda e, i: e["QU0504-KH0519"]["segmentations"]["S2"].__setitem__("p", 0.5))
    problems = run(data)
    assert any("QU0504-KH0519" in p and "S2.p" in p for p in problems)


def test_altered_status_and_count_fail(data):
    edit(data, lambda e, i: (e["QU1001"]["segmentations"]["S1"].__setitem__("status", "not_compatible"),
                             e["FINDING-S1"]["counts"].__setitem__("compatible", 7)))
    problems = run(data)
    assert any("S1.status" in p for p in problems) and any("counts.compatible" in p for p in problems)


def test_text_that_does_not_show_the_figure_fails(data):
    edit(data, lambda e, i: e["QU1001"]["contrast"][0]["text"].__setitem__("en", "p is tiny"))
    assert any("English text" in p for p in run(data))


def test_control_text_showing_a_bh_figure_fails(data):
    edit(data, lambda e, i: e["QU1001"]["contrast"][0]["text"].__setitem__("en", "p = 0.305, BH-adjusted p = 0.305."))
    assert any("QU1001" in p and "English" in p for p in run(data))


def test_comma_decimal_in_spanish_text_fails(data):
    edit(data, lambda e, i: e["QU0504-KH0519"]["contrast"][0]["text"].__setitem__("es", "p = 0,003, p ajustado BH = 1,000."))
    assert any("decimal point" in p for p in run(data))


def test_monolingual_fuente_fails(data):
    edit(data, lambda e, i: e["QU1001"].__setitem__("fuente", "Chiqaq analysis view"))
    assert any("QU1001" in p and "fuente" in p for p in run(data))


def test_missing_entry_for_published_view_fails(data):
    edit(data, lambda e, i: i["entries"].remove(e["QU1001"]))
    assert any("QU1001" in p and "missing" in p for p in run(data))


def test_source_without_declared_license_fails(data):
    edit(data, lambda e, i: e["SRC-OKR"].__setitem__("license", "proprietary"))
    assert any("SRC-OKR" in p and "license" in p for p in run(data))


def test_broken_local_link_fails(data):
    edit(data, lambda e, i: e["QU1001"]["contrast"][0].__setitem__("url", "data/nope.json"))
    assert any("nope.json" in p for p in run(data))


def test_url_down_fails_online_but_not_offline(data):
    down = "https://github.com/khipulab/open-khipu-repository"

    def status(url):
        return 503 if url == down else 200

    online = run(data, online=True, status_of=status)
    assert any(down in p and "503" in p for p in online)
    assert run(data, online=False, status_of=status) == []


def test_all_urls_up_passes_online(data):
    assert run(data, online=True, status_of=lambda url: 200) == []


def test_cli_prints_result_and_exit_code(data, capsys):
    assert vs.main(["--offline", "--data", str(data)]) == 0
    assert "RESULT: PASS" in capsys.readouterr().out
    edit(data, lambda e, i: e["QU1001"]["segmentations"]["S2"].__setitem__("p_bh", 0.9))
    assert vs.main(["--offline", "--data", str(data)]) == 1
    assert "RESULT: FAIL" in capsys.readouterr().out
