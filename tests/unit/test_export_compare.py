# test_export_compare.py: the compare export copies every figure of a view unchanged; expanding it gives back the original.
# Uses four real views of the analysis run (dev/analisis@80319cc): a partial score, a full score, not evaluable and the model.
import json
from pathlib import Path

import pytest

from pipeline.export_compare import SOURCE, expand, export, khipu_doc, key_of

SRC = Path(__file__).resolve().parents[1] / "fixtures" / "compare_src"
KEYS = ["QU0504-KH0519", "QU0109-KH0112", "QU0009-KH0010", "QU1001"]


def original(key, seg):
    return json.loads((SRC / f"{key}.{seg}.json").read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def out(tmp_path_factory):
    d = tmp_path_factory.mktemp("compare")
    assert export(SRC, d) == len(KEYS)
    return d


@pytest.mark.parametrize("key", KEYS)
@pytest.mark.parametrize("seg", ["S1", "S2"])
def test_expanded_view_equals_the_original_field_by_field(out, key, seg):
    doc = json.loads((out / f"{key}.json").read_text(encoding="utf-8"))
    assert expand(doc, seg) == original(key, seg)


def test_index_copies_the_figures_and_names_the_source(out):
    index = json.loads((out / "index.json").read_text(encoding="utf-8"))
    assert index["source"] == SOURCE == "dev/analisis@80319cc, n=1000, seed 1549"
    assert index["count"] == len(KEYS) == len(index["entries"])
    by = {(e["id"], e["kh"]): e for e in index["entries"]}
    for key in KEYS:
        for seg in ("S1", "S2"):
            view = original(key, seg)
            e = by[(view["id"], view["kh"])][seg]
            assert (e["status"], e["reason"], e["score"]) == (view["status"], view["reason"], view["score"])
            nl = view["null"]
            assert (e["p"], e["p_bh"], e["observed"]) == ((None, None, None) if nl is None else (nl["p"], nl["p_bh"], nl["observed"]))


def test_the_lowest_p_khipu_keeps_its_figures(out):
    doc = json.loads((out / "QU0504-KH0519.json").read_text(encoding="utf-8"))
    s1 = doc["S1"]
    assert s1["null"]["p"] == 0.002997002997002997 and s1["null"]["p_bh"] == 1.0
    assert s1["score"] == {"sum": None, "structure": None, "color": 0.8333333333333334, "round": None}


def test_one_file_per_khipu_plus_the_index(out):
    assert sorted(p.name for p in out.glob("*.json")) == sorted(["index.json", *[f"{k}.json" for k in KEYS]])


def test_cords_and_groups_are_stored_once(out):
    doc = json.loads((out / "QU0504-KH0519.json").read_text(encoding="utf-8"))
    assert "cords" in doc and "cords" not in doc["S1"] and "groups" not in doc["S2"]


def test_a_khipu_whose_segmentations_disagree_on_cords_is_refused():
    s1, s2 = original("QU0504-KH0519", "S1"), original("QU0504-KH0519", "S2")
    s2["cords"][0]["value"] = -1
    with pytest.raises(ValueError):
        khipu_doc(s1, s2)


def test_key_has_no_kh_part_for_the_model():
    assert key_of(original("QU1001", "S1")) == "QU1001"
