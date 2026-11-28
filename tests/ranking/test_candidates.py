# test_candidates.py: the five and the sixth, and fewer than six compatible (ranking-and-null.md B4-B5).
import pytest

from pipeline.analysis import assign_ranks, candidate_list


def make(i, observed):
    return {"id": f"QU{i:04d}", "kh": "KH0001", "status": "compatible", "rank": None,
            "score": {"sum": observed, "structure": None, "color": 1.0, "round": observed / 2},
            "null": {"n": 1000, "bins": [], "observed": observed, "p": 0.01 * i, "p_bh": 0.01 * i}}


def test_five_and_sixth_with_gap():
    views = [make(i, 1 - 0.05 * i) for i in range(1, 9)]
    assign_ranks(views)
    out = candidate_list(views)
    assert [c["rank"] for c in out["candidates"]] == [1, 2, 3, 4, 5, 6]
    assert [c["sixth"] for c in out["candidates"]] == [False] * 5 + [True]
    gap = out["candidates"][5]["difference_vs_rank_5"]
    assert gap["sum"] == pytest.approx(-0.05) and gap["structure"] is None and gap["color"] == 0.0
    assert gap["p_bh"] == pytest.approx(0.01)


def test_fewer_than_six():
    views = [make(i, 0.9 - 0.1 * i) for i in range(1, 4)]
    views.append({**make(9, 0.99), "status": "not_compatible"})
    assign_ranks(views)
    out = candidate_list(views)
    assert out["compatible"] == 3
    assert [c["rank"] for c in out["candidates"]] == [1, 2, 3]
    assert all(c["id"] != "QU0009" for c in out["candidates"])
