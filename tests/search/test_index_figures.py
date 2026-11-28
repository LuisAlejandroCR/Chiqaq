# test_index_figures.py: every figure of the search index equals the one in its source view (data/*.json);
# the builder is deterministic, ignores sources without a license and keeps the no-license list out.
import json
import shutil
from pathlib import Path

from pipeline import search_index as si

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "web" / "public" / "data"


def load(name):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


def entries():
    return {e["id"]: e for e in load("search-index.json")["entries"]}


def test_view_figures_equal_their_json():
    qu = entries()["QU1001"]
    for seg, rec in qu["segmentations"].items():
        view = load(rec["view"])
        assert view["segmentation"] == seg
        assert (rec["status"], rec["reason"]) == (view["status"], view["reason"])
        assert (rec["p"], rec["p_bh"]) == (view["null"]["p"], view["null"]["p_bh"])


def test_lowest_p_equals_corpus():
    low = load("corpus.json")["lowest_p"]
    rec = entries()["QU0504-KH0519"]["segmentations"][low["segmentation"]]
    assert (rec["status"], rec["p"], rec["p_bh"]) == (low["status"], low["p"], low["p_bh"])


def test_findings_equal_corpus():
    corpus = load("corpus.json")
    for seg in ("S1", "S2"):
        f = entries()[f"FINDING-{seg}"]
        s = corpus["segmentations"][seg]
        assert f["counts"] == {k: s[k] for k in ("compatible", "not_compatible", "not_evaluable")}
        assert f["reasons"] == s["not_evaluable_reasons"]
        assert (f["p_global"], f["survivors_bh"], f["records"]) == (s["p_global"], s["survivors_bh"], corpus["records"])


def test_contrast_figures_equal_record_and_text_shows_them():
    for e in entries().values():
        for c in e.get("contrast", []):
            if c["kind"] != "null":
                continue
            rec = e["segmentations"][c["segmentation"]]
            assert c["figures"] == {"p": rec["p"], "p_bh": rec["p_bh"]}
            for lang in ("en", "es"):
                assert si.fmt(rec["p"]) in c["text"][lang]
                assert not __import__("re").search(r"[0-9],[0-9]", c["text"][lang])
                if e["control"]:
                    assert si.NA_CONTROL[lang] in c["text"][lang]
                else:
                    assert si.fmt(rec["p_bh"]) in c["text"][lang]


def test_control_text_never_presents_a_bh_figure():
    qu = entries()["QU1001"]
    for c in qu["contrast"]:
        if c["kind"] == "null":
            assert "BH-adjusted p = " not in c["text"]["en"] and "p ajustado BH = " not in c["text"]["es"]


def test_texts_use_the_decimal_point_in_both_languages():
    import re
    for e in entries().values():
        for c in e.get("contrast", []):
            assert not re.search(r"[0-9],[0-9]", c["text"]["es"]), c["text"]["es"]


def test_fuente_is_bilingual_everywhere():
    for e in entries().values():
        assert e["fuente"]["en"] and e["fuente"]["es"], e["id"]


def test_contrast_has_erratum_for_control_and_origin_for_others():
    e = entries()
    assert any(c["kind"] == "erratum" and c["url"].startswith("PREREGISTRO.md") for c in e["QU1001"]["contrast"])
    assert any(c["kind"] == "external" for c in e["QU0504-KH0519"]["contrast"])


def test_committed_index_is_what_the_builder_makes(tmp_path):
    committed = load("search-index.json")
    rebuilt = si.build_index(DATA, si.EXTERNAL, committed["generated"])
    assert rebuilt == committed


def test_source_without_license_is_not_indexed(tmp_path):
    ext = json.loads(si.EXTERNAL.read_text(encoding="utf-8"))
    ext["sources"].append({"id": "SRC-NOLIC", "name": "No license", "title": "t", "url": "https://example.org/x",
                           "license": "", "license_url": ""})
    path = tmp_path / "external.json"
    path.write_text(json.dumps(ext), encoding="utf-8")
    ids = {e["id"] for e in si.build_index(DATA, path, "2026-11-28")["entries"]}
    assert "SRC-NOLIC" not in ids and "SRC-OKR" in ids


def test_builder_is_deterministic_and_writes_file(tmp_path):
    for f in DATA.glob("*.json"):
        shutil.copy(f, tmp_path / f.name)
    a = si.build_index(tmp_path, si.EXTERNAL, "2026-11-28")
    si.write_index(a, tmp_path)
    assert json.loads((tmp_path / "search-index.json").read_text(encoding="utf-8")) == si.build_index(tmp_path, si.EXTERNAL, "2026-11-28")
