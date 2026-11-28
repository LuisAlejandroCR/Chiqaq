# test_specs.py: table of specifications R0-R6 (docs/specs/sensitivity.md D1-D5).
import json

from conftest import ROOT
from pipeline.rule import R0, evaluate
from pipeline.sensitivity import SPEC_PARAMS, SPECS, observed_counts
from test_nulls import amendment_table


def test_rows_and_single_change(sens_run):
    rows = sens_run["files"]["specs.json"]["rows"]
    assert list(rows) == ["R0", "R1", "R2", "R3", "R4", "R5", "R6"]
    base = SPEC_PARAMS["R0"]
    expected = {"R1": {"contiguous": True}, "R2": {"g2_min": 0.8}, "R3": {"block_tol": 0.05},
                "R4": {"groups": 5}, "R5": {"g2_min": 0.6}, "R6": {"block_tol": 0.15}}
    for name, change in expected.items():
        params = rows[name]["parameters"]
        diff = {k: v for k, v in params.items() if v != base[k]}
        assert diff == change
    table = amendment_table("| Row | Change relative to R0 | Direction |")
    for name, change, direction in table:
        assert (rows[name]["change"], rows[name]["direction"]) == (change, direction)


def test_r0_equals_primary(sens_run):
    records = sens_run["records"]
    primary = {"S1": {"compatible": 0, "not_compatible": 0, "not_evaluable": 0},
               "S2": {"compatible": 0, "not_compatible": 0, "not_evaluable": 0}}
    for r in records:
        ev = evaluate(r.cords)
        primary["S1"][ev.s1.status] += 1
        primary["S2"][ev.s2.status] += 1
    row = sens_run["files"]["specs.json"]["rows"]["R0"]["segmentations"]
    assert row["S1"]["corpus"] == primary["S1"] and row["S2"]["corpus"] == primary["S2"]


def test_row_fields(sens_run):
    for name, row in sens_run["files"]["specs.json"]["rows"].items():
        for seg, d in row["segmentations"].items():
            assert set(d["corpus"]) == {"compatible", "not_compatible", "not_evaluable"}
            assert isinstance(d["qu1001_compatible"], bool)
            for null in ("N0", "N2"):
                for subject in ("qu1001", "corpus"):
                    r = d[f"fpr_{null}"][subject]
                    assert {"value", "ci_low", "ci_high"} <= set(r)


def test_no_row_selected(sens_run):
    text = json.dumps(sens_run["files"]["specs.json"]).lower()
    report = (sens_run["out"] / "sensitivity" / "report.md").read_text(encoding="utf-8").lower()
    for word in ("selected", "chosen", "recommended", "best"):
        assert word not in text and word not in report
    assert list(sens_run["files"]["specs.json"]["rows"]) == list(SPECS)


def test_stricter_rows_monotone(sens_run):
    rows = sens_run["files"]["specs.json"]["rows"]
    for seg in ("S1", "S2"):
        base = rows["R0"]["segmentations"][seg]["corpus"]["compatible"]
        for name in ("R1", "R2", "R3"):
            assert rows[name]["segmentations"][seg]["corpus"]["compatible"] <= base
    # the same on records built to sit near the edges
    for r in sens_run["records"]:
        for name in ("R1", "R2", "R3"):
            assert evaluate(r.cords, SPECS[name]["spec"]).s2.status != "compatible" or evaluate(r.cords, R0).s2.status == "compatible"
