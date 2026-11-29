# test_r7.py: tests of the exploratory variant R7 (pipeline/exploratory/r7.py) against
# docs/amendment-4/R7_spec.md: zero reading, G2 over non-zero values, near_empty_stretch, and an untouched primary path.
import hashlib
import json
import sqlite3
from pathlib import Path

from conftest import make_record, toy_cords
from pipeline.exploratory.r7 import (NEAR_EMPTY, evaluate_r7, g2_r7, load_records_r7, render, run_r7,
                                     spec_sha256, value_r7)
from pipeline.load import Cord, load_records
from pipeline.nulls import permute_cords, record_key, stream, N0
from pipeline.rule import COMPATIBLE, NOT_COMPATIBLE, NOT_EVALUABLE, evaluate

ROOT = Path(__file__).resolve().parents[2]
RULE_SHA256 = "b1888e960f5cf2a273e012eaef7d15d5b4e8cdd2b233b1ee5802081c906895a6"  # PREREGISTRO.md, Amendment 3


def test_value_reading_only_no_knots_becomes_zero():
    assert value_r7(40, "available") == 40
    assert value_r7(None, "no_knots") == 0
    assert value_r7(7, "omitted_knots") is None
    assert value_r7(5, "invalid_contribution") is None


def test_g2_four_zeros_and_one_forty_is_near_empty():
    assert g2_r7([0, 0, 0, 0, 40]) is None


def test_stretch_with_one_non_zero_value_is_not_evaluable_near_empty():
    cords = toy_cords(stretch_values=(0, 0, 0, 0, 0, 40), tail=40)
    ev = evaluate_r7(cords)
    assert (ev.s1.status, ev.s1.reason) == (NOT_EVALUABLE, NEAR_EMPTY)
    assert (ev.s2.status, ev.s2.reason) == (NOT_EVALUABLE, NEAR_EMPTY)
    assert evaluate(cords).s2.status == COMPATIBLE  # R0 counts the zeros as multiples of 40


def test_g2_is_read_on_the_three_non_zero_values():
    assert g2_r7([0, 40, 0, 80, 0, 120]) is True
    ev = evaluate_r7(toy_cords(stretch_values=(0, 40, 0, 80, 0, 120), tail=240))
    assert ev.s1.status == COMPATIBLE and ev.s2.status == COMPATIBLE


def test_zeros_leave_the_denominator():
    # 2 of 3 non-zero values are multiples of 40 (67 % < 70 %); counting the zeros would give 5 of 6
    cords = toy_cords(stretch_values=(0, 40, 0, 80, 0, 50), tail=170)
    assert g2_r7([0, 40, 0, 80, 0, 50]) is False
    assert evaluate_r7(cords).s2.status == NOT_COMPATIBLE
    assert evaluate(cords).s2.status == COMPATIBLE


def test_no_group_ids_keeps_precedence_over_near_empty():
    ev = evaluate_r7(toy_cords(stretch_values=(0, 0, 0, 0, 0, 40), tail=40, group_ids=False))
    assert ev.s1.reason == "no_group_ids"
    assert ev.s2.reason == NEAR_EMPTY


def test_r7_equals_r0_without_zero_values(control_cords):
    key = record_key("QU1001", 0)
    for r in range(150):
        perm = permute_cords(control_cords, stream(key, N0, r))
        assert evaluate_r7(perm) == evaluate(perm)
    for cords in (control_cords, toy_cords(), toy_cords(tail=300)):
        assert evaluate_r7(cords) == evaluate(cords)


def build_db(path):
    con = sqlite3.connect(path)
    con.executescript("""
        CREATE TABLE quipu (quipu_id TEXT PRIMARY KEY, okr_ids TEXT NOT NULL);
        CREATE TABLE cord (cord_id TEXT PRIMARY KEY, quipu_id TEXT, record_index INTEGER, recorded_order INTEGER,
            total_value INTEGER, color_pattern TEXT, value_status TEXT, color_status TEXT, okr_level INTEGER,
            okr_group_id INTEGER);
        INSERT INTO quipu VALUES ('QU0001', '["KH0002"]');
    """)
    rows = [
        ("c1", "QU0001", 1, 1, 40, "W", "available", "complete", 1, 7),
        ("c2", "QU0001", 1, 2, None, "AB", "no_knots", "complete", 1, 7),
        ("c3", "QU0001", 1, 3, 7, "AB", "omitted_knots", "complete", 1, 7),
        ("c4", "QU0001", 1, 4, None, "W", "invalid_contribution", "complete", 1, 8),
        ("s1", "QU0001", 1, 1, 9, "W", "no_knots", "complete", 2, 7),
    ]
    con.executemany("INSERT INTO cord VALUES (?,?,?,?,?,?,?,?,?,?)", rows)
    con.commit()
    con.close()


def test_loader_sets_only_no_knots_to_zero_and_primary_loader_is_unchanged(tmp_path):
    db = tmp_path / "q.sqlite"
    build_db(db)
    (primary,) = load_records(db)
    (r7,) = load_records_r7(db)
    assert [c.value for c in primary.cords] == [40, None, None, None]
    assert [c.value for c in r7.cords] == [40, 0, None, None]
    assert [(c.order, c.color, c.group_id) for c in r7.cords] == [(c.order, c.color, c.group_id) for c in primary.cords]


def test_primary_rule_file_is_the_pinned_one():
    # Amendment 3 hashed the file with CRLF line endings; a checkout may have either ending
    lf = (ROOT / "pipeline" / "rule.py").read_bytes().replace(b"\r\n", b"\n")
    crlf = lf.replace(b"\n", b"\r\n")
    assert RULE_SHA256 in {hashlib.sha256(lf).hexdigest(), hashlib.sha256(crlf).hexdigest()}


def test_primary_run_does_not_import_the_exploratory_module():
    text = (ROOT / "pipeline" / "__main__.py").read_text(encoding="utf-8")
    run_body = text.split("def run(args):")[1].split("\ndef ")[0]
    assert "exploratory" not in run_body
    for name in ("analysis.py", "rule.py", "load.py", "nulls.py", "score.py", "export.py"):
        assert "exploratory" not in (ROOT / "pipeline" / name).read_text(encoding="utf-8")


def test_spec_hash_matches_the_frozen_file():
    want = (ROOT / "docs" / "amendment-4" / "R7_spec.sha256").read_text(encoding="utf-8").split()[0]
    assert spec_sha256() == want


def test_small_run_reports_every_section(control_cords):
    records = [make_record("QU0001", toy_cords()),
               make_record("QU0002", toy_cords(stretch_values=(0, 0, 0, 0, 0, 40), tail=40)),
               make_record("QU0003", toy_cords(stretch_values=(0, 40, 0, 80, 0, 50), tail=170))]
    summary = run_r7(records, control_cords, n=20, workers=1)
    assert json.loads(json.dumps(summary)) == summary
    s2 = summary["segmentations"]["S2"]
    assert (s2["compatible"], s2["not_compatible"], s2["not_evaluable"]) == (1, 1, 1)
    assert s2["not_evaluable_reasons"] == {NEAR_EMPTY: 1}
    assert [x["id"] for x in s2["compatibles"]] == ["QU0001"]
    assert summary["control"]["S1"] == COMPATIBLE and summary["control"]["strong"]
    assert summary["control"]["negative_control"]["S2"]["trials"] == 20
    text = render(summary, "0" * 64)
    for heading in ("## Baskets", "## Compatible records and Benjamini-Hochberg", "## Positive control", "## Negative control"):
        assert heading in text
    assert run_r7(records, control_cords, n=20, workers=1) == summary


def test_negative_control_matches_r0_on_the_control(control_cords):
    from pipeline.analysis import analyze_record
    from pipeline.exploratory.r7 import analyze_record_r7

    job = (record_key("QU1001", 0), control_cords, 60)
    assert analyze_record_r7(job)["compat"] == analyze_record(job)["compat"]


def test_g3_r7_equals_rule_g3_with_zero_segments():
    import random

    from pipeline.exploratory.r7 import g3_r7
    from pipeline.rule import g3

    rng = random.Random(1549)
    for _ in range(400):
        n = rng.randint(2, 12)
        sums = [rng.choice([0, 0, 0, 1, 2, 5, 40, 80, 120, 300]) for _ in range(n)]
        k = rng.randint(1, n - 1)
        start = rng.randint(0, n - k)
        stretch = set(range(start, start + k))
        assert g3_r7(sums, stretch) == g3(sums, stretch)


def test_score_record_r7_equals_score_record_on_zero_records(control_cords):
    import random

    from pipeline.exploratory.r7 import score_record_r7
    from pipeline.score import score_record

    rng = random.Random(40)
    records = [control_cords, toy_cords(stretch_values=(0, 40, 0, 80, 0, 120), tail=240)]
    for _ in range(60):
        n = rng.randint(6, 14)
        records.append(tuple(Cord(i + 1, rng.choice("XY"), rng.choice([0, 0, 0, 40, 80, 7]), i // 3 + 1)
                             for i in range(n)))
    for cords in records:
        for r in range(5):
            perm = permute_cords(cords, stream(record_key("T", len(cords)), N0, r))
            ev = evaluate_r7(perm)
            for seg, v in (("S1", ev.s1), ("S2", ev.s2)):
                assert score_record_r7(perm, seg, verdict=v) == score_record(perm, seg, verdict=v)
