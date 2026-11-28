# test_nulls.py: the four nulls N0-N3 of Amendment 2 (docs/specs/sensitivity.md A1-A5).
import re
from collections import Counter

from conftest import ROOT, make_record, sensitivity_records, toy_cords
from pipeline.analysis import analyze_record, statistic
from pipeline.load import Cord
from pipeline.nulls import N0, N1, N2, donor_pool, permute_cords, permute_values, record_key, stream, substitute_values
from pipeline.rule import evaluate, runs
from pipeline.sensitivity import NULLS, _perm_for, stratum


def amendment_table(header):
    text = (ROOT / "PREREGISTRO.md").read_text(encoding="utf-8")
    start = text.index("Amendment 2: post hoc sensitivity analysis, frozen before execution")
    block = text[start:]
    i = block.index(header)
    rows = []
    for line in block[i:].splitlines()[2:]:
        if not line.startswith("|"):
            break
        rows.append([c.strip() for c in line.strip().strip("|").split("|")])
    return rows


def test_four_nulls_documented(sens_run):
    assert list(sens_run["files"]["nulls.json"]["nulls"]) == ["N0", "N1", "N2", "N3"]
    rows = amendment_table("| Null | Operation | Keeps | Breaks |")
    assert [r[0] for r in rows] == ["N0", "N1", "N2", "N3"]
    for name, operation, keeps, breaks in rows:
        entry = sens_run["files"]["nulls.json"]["nulls"][name]
        assert (entry["keeps"], entry["breaks"]) == (keeps.rstrip("."), breaks.rstrip("."))
        assert entry["operation"] == operation


def test_n0_equals_primary_null(control_cords):
    key = record_key("QU0001", 1)
    primary = analyze_record((key, control_cords, 8))
    for r in range(8):
        perm, _ = _perm_for("N0", control_cords, key, r, {})
        assert perm == permute_cords(control_cords, stream(key, N0, r))
        for seg in ("S1", "S2"):
            assert statistic(perm, seg) == primary["stats"][seg][r]


def test_invariants_n0_n1_n2(control_cords):
    key = 5
    for null in ("N0", "N1", "N2"):
        for r in range(10):
            perm, _ = _perm_for(null, control_cords, key, r, {})
            if null in ("N0", "N1"):
                assert Counter(c.color for c in perm) == Counter(c.color for c in control_cords)
            assert Counter(c.value for c in perm) == Counter(c.value for c in control_cords)
            assert [c.group_id for c in perm] == [c.group_id for c in control_cords]
            if null == "N2":
                assert [c.color for c in perm] == [c.color for c in control_cords]
                assert runs([c.color for c in perm]) == runs([c.color for c in control_cords])
    assert _perm_for("N1", control_cords, key, 0, {})[0] != _perm_for("N0", control_cords, key, 0, {})[0]  # own stream


def test_n1_strata_preserved(sens_run, control_cords):
    for rec in sens_run["records"] + [make_record("QU1001", control_cords)]:
        for r in range(5):
            perm, _ = _perm_for("N1", rec.cords, record_key(rec.quipu_id, 1), r, {})
            assert stratum(perm) == stratum(rec.cords)
    n1 = sens_run["files"]["fpr.json"]["nulls"]["N1"]
    for seg in ("S1", "S2"):
        evaluable = n1["subjects"]["corpus"][seg]["evaluable_records"]
        assert sum(v["records"] for v in n1["strata"][seg].values()) == evaluable
    assert n1["qu1001_stratum"] == stratum(control_cords)


def test_n3_donor_rules():
    recs = sensitivity_records()
    pool = donor_pool([(record_key(r.quipu_id, 1), r.cords) for r in recs if r.cords])
    toy = recs[0]
    key = record_key(toy.quipu_id, 1)
    seen_donors = set()
    for r in range(30):
        new, m = substitute_values(toy.cords, key, pool, stream(key, 3, r))
        assert m == len(toy.cords) == 7  # another 7-cord record exists
        assert [c.color for c in new] == [c.color for c in toy.cords]
        assert [c.group_id for c in new] == [c.group_id for c in toy.cords]
        values = tuple(c.value for c in new)
        seen_donors.add(values)
    donors = {d[1] for d in pool[7] if d[0] != key}
    assert seen_donors <= donors
    only = {7: [(key, (1, 2, 3, 4, 5, 6, 7)), (key + 1, (7, 6, 5, 4, 3, 2, 1))]}
    for r in range(20):  # a record is never its own donor
        new, _ = substitute_values(toy.cords, key, only, stream(key, 3, r))
        assert tuple(c.value for c in new) == (7, 6, 5, 4, 3, 2, 1)
    # the 9-cord record draws from the other 9-cord record, never from itself
    long = recs[5]
    lk = record_key(long.quipu_id, 1)
    new, m = substitute_values(long.cords, lk, pool, stream(lk, 3, 0))
    assert len(long.cords) == 9 and m == 9
    assert tuple(c.value for c in new) == tuple(c.value for c in recs[2].cords)
    solo = {3: [(1, (1, 2, 3))]}
    _, m = substitute_values((Cord(1, "A", 0, 1),) * 5, 99, solo, stream(0, 3, 0))
    assert m == 3  # nearest cord count when none matches
