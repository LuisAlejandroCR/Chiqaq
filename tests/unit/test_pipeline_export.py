# test_pipeline_export.py: unit tests of pipeline/export.py; every view built must pass contracts/validate.py.
import importlib.util
import json
from pathlib import Path

from pipeline.export import build_view, contract_color, rgb_of, summarize, view_name, write_view
from pipeline.load import Cord, cords_from_view
from pipeline.rule import evaluate

ROOT = Path(__file__).resolve().parents[2]
FIXTURE = ROOT / "contracts" / "fixtures" / "valid" / "QU1001.json"
spec = importlib.util.spec_from_file_location("chiqaq_validate", ROOT / "contracts" / "validate.py")
validate = importlib.util.module_from_spec(spec)
spec.loader.exec_module(validate)


def check_view(view, tmp_path):
    return validate.check(write_view(tmp_path, view))


def test_control_views_validate_and_reproduce_the_fixture_groups(tmp_path):
    fixture = json.loads(FIXTURE.read_text(encoding="utf-8"))
    cords = cords_from_view(fixture)
    evaluation = evaluate(cords)
    for seg in ("S1", "S2"):
        view = build_view("QU1001", None, cords, evaluation, seg, {})
        assert check_view(view, tmp_path) == []
        assert view["status"] == "compatible" and view["segmentation"] == seg
        assert view["placeholder"] is False
        assert (view["score"], view["null"], view["rank"]) == (None, None, None)
        assert view["groups"] == fixture["groups"]
        assert view["cords"] == fixture["cords"]


def test_not_evaluable_view_has_reason_and_null_sums(tmp_path):
    cords = [Cord(i, "XY"[i % 2], None if i == 3 else 40, i) for i in range(1, 8)]
    view = build_view("QU0005", "KH0009", cords, evaluate(cords), "S2", {"X": [1, 2, 3], "Y": [4, 5, 6]})
    assert view["status"] == "not_evaluable" and view["reason"]
    assert check_view(view, tmp_path) == []
    assert [c["value"] for c in view["cords"] if c["order"] == 3] == [None]
    assert any(g["sum"] is None for g in view["groups"])


def test_empty_record_view_validates(tmp_path):
    view = build_view("QU0006", None, (), evaluate(()), "S1", {})
    assert view["reason"] == "no_level1_cords"
    assert check_view(view, tmp_path) == []


def test_duplicate_recorded_orders_fall_back_to_positions(tmp_path):
    cords = [Cord(o, "XY"[i % 2], 40, 1) for i, o in enumerate([1, 1, 2, 3, 4, 5, 6])]
    view = build_view("QU0007", None, cords, evaluate(cords), "S2", {})
    assert [c["order"] for c in view["cords"]] == list(range(1, 8))
    assert check_view(view, tmp_path) == []


def test_color_is_sanitized_for_the_contract():
    assert contract_color("DB | W") == "DB|W"
    assert contract_color("YB:W") == "YB:W"
    assert contract_color("AB-W") is None
    assert contract_color(None) is None


def test_rgb_single_multi_and_unknown():
    catalog = {"W": [244, 244, 244], "KB": [56, 23, 12]}
    assert rgb_of("W", catalog) == [244, 244, 244]
    assert rgb_of("W:KB", catalog) == [[244, 244, 244], [56, 23, 12]]
    assert rgb_of("W:ZZ", catalog) is None
    assert rgb_of(None, catalog) is None


def test_file_names_and_summary_counts():
    cords = cords_from_view(json.loads(FIXTURE.read_text(encoding="utf-8")))
    evaluation = evaluate(cords)
    view = build_view("QU0001", "KH0002", cords, evaluation, "S2", {})
    assert view_name(view) == "QU0001-KH0002.S2.json"
    summary = summarize([(None, evaluation), (None, evaluate([]))], {"id": "QU1001"}, {})
    assert summary["segmentations"]["S2"]["compatible"] == 1
    assert summary["segmentations"]["S2"]["not_evaluable"] == 1
    assert summary["segmentations"]["S2"]["not_evaluable_reasons"] == {"no_level1_cords": 1}
    assert summary["strong"] == 1
