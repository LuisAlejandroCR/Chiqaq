# test_summary.py: run summary of the null: survivors, p_global and the chance baseline (ranking-and-null.md B6, C7).
from types import SimpleNamespace

from pipeline.analysis import primary_summary, summarize_null
from pipeline.rule import COMPATIBLE, NOT_COMPATIBLE, Verdict


def fake(status, observed, perms, compat_reps, n):
    ev = SimpleNamespace(s1=Verdict(status), s2=Verdict(status))
    sc = SimpleNamespace(statistic=observed)
    flags = bytes(1 if j in compat_reps else 0 for j in range(n))
    return {"evaluation": ev, "scores": {"S1": sc, "S2": sc}, "stats": {"S1": perms, "S2": perms},
            "hard": {"S1": perms, "S2": perms}, "compat": {"S1": flags, "S2": flags}}


def test_zero_survivors_reported():
    n = 20
    results = [fake(NOT_COMPATIBLE, 0.2, [0.2] * n, set(), n) for _ in range(5)]
    ns = summarize_null(results, n)
    block = primary_summary(results, ns, {i: (f"QU{i:04d}", None) for i in range(5)}, n)
    for seg in ("S1", "S2"):
        assert block["segmentations"][seg]["survivors_message"] == "0 records survive BH"
        assert block["segmentations"][seg]["survivors"] == []


def test_p_global_formula():
    n = 10
    # observed: 1 compatible record; replicates have counts 2, 1, 0, 0, ... (two records, replicate 0 hits both)
    results = [fake(COMPATIBLE, 0.9, [0.1] * n, {0, 1}, n), fake(NOT_COMPATIBLE, 0.1, [0.1] * n, {0}, n)]
    ns = summarize_null(results, n)["S2"]
    assert ns["observed_compatible"] == 1
    assert ns["p_global"] == (1 + 2) / (n + 1)  # replicates 0 (count 2) and 1 (count 1) are >= 1
    assert ns["baseline"] == {"mean": 0.3, "max": 2, "replicates": n}
