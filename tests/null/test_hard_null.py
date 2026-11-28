# test_hard_null.py: "strong" needs p_bh <= 0.05 under both nulls (ranking-and-null.md C8), and the harder null's shape.
from types import SimpleNamespace

from conftest import toy_cords
from pipeline.analysis import summarize_null
from pipeline.nulls import N2, permute_values, stream
from pipeline.rule import NOT_COMPATIBLE, Verdict


def test_strong_needs_both_nulls():
    n = 999
    ev = SimpleNamespace(s1=Verdict(NOT_COMPATIBLE), s2=Verdict(NOT_COMPATIBLE))
    sc = SimpleNamespace(statistic=1.0)
    low, high = [0.0] * n, [1.0] * n

    def rec(stats, hard):
        return {"evaluation": ev, "scores": {"S1": sc, "S2": sc}, "stats": {"S1": stats, "S2": stats},
                "hard": {"S1": hard, "S2": hard}, "compat": {"S1": bytes(n), "S2": bytes(n)}}

    results = [rec(low, low), rec(low, high)]  # the second survives the within-record null only
    ns = summarize_null(results, n)["S2"]
    assert ns["survivors_bh"] == [0, 1]
    assert ns["strong_both_nulls"] == [0]
    assert ns["p_bh_hard"][1] > 0.05


def test_hard_null_keeps_colors_and_boundaries_and_shuffles_values():
    cords = toy_cords(stretch_values=(40, 80, 120, 160, 200, 240), tail=300)
    perm = permute_values(cords, stream(1, N2, 0))
    assert [c.color for c in perm] == [c.color for c in cords]
    assert [c.group_id for c in perm] == [c.group_id for c in cords]
    assert sorted(c.value for c in perm) == sorted(c.value for c in cords)
    assert [c.value for c in perm] != [c.value for c in cords]
