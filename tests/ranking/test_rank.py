# test_rank.py: ranking set, order with tie-breaks, and one ranking per segmentation (ranking-and-null.md B1-B3).
import random

from conftest import make_record, toy_cords
from pipeline.analysis import assign_ranks, build_primary_views, record_job, run_jobs, summarize_null


def view(qid, status="compatible", observed=0.5, p_bh=0.5, kh="KH0001", seg="S2"):
    ev = status != "not_evaluable"
    return {"id": qid, "kh": kh, "status": status, "segmentation": seg, "rank": None,
            "null": {"n": 1000, "bins": [], "observed": observed, "p": p_bh, "p_bh": p_bh} if ev else None}


def test_only_compatible_ranked():
    views = [view("QU0001", observed=0.9), view("QU0002", "not_compatible", 0.99), view("QU0003", "not_evaluable"),
             view("QU0004", observed=0.7), view("QU0005", observed=0.8)]
    assign_ranks(views)
    ranks = {v["id"]: v["rank"] for v in views}
    assert ranks == {"QU0001": 1, "QU0005": 2, "QU0004": 3, "QU0002": None, "QU0003": None}


def test_order_and_tiebreaks():
    views = [view("QU0005", observed=0.5, p_bh=0.2), view("QU0004", observed=0.5, p_bh=0.1),
             view("QU0003", observed=0.5, p_bh=0.1), view("QU0002", observed=0.5, p_bh=0.1),
             view("QU0001", observed=0.5, p_bh=0.1), view("QU0006", observed=0.9, p_bh=0.9)]
    pairs = {("QU0004", "KH0001"): (2, 0), ("QU0003", "KH0001"): (1, 3), ("QU0002", "KH0001"): (1, 1)}
    expected = None
    for seed in range(5):
        shuffled = views[:]
        random.Random(seed).shuffle(shuffled)
        assign_ranks(shuffled, pairs)
        order = [v["id"] for v in sorted(shuffled, key=lambda v: v["rank"])]
        expected = expected or order
        assert order == expected
    # observed desc, p_bh asc, 2:1 desc, 10:1 desc, (id, kh) asc
    assert expected == ["QU0006", "QU0004", "QU0003", "QU0002", "QU0001", "QU0005"]


def test_ranked_per_segmentation():
    recs = [make_record("QU0001", toy_cords()), make_record("QU0002", toy_cords(tail=250))]
    results = run_jobs([record_job(r, 5) for r in recs], workers=1)
    views = build_primary_views(recs, results, summarize_null(results, 5), {}, 5)
    for seg in ("S1", "S2"):
        assert all(v["segmentation"] == seg for v in views[seg])
        compat = [v for v in views[seg] if v["status"] == "compatible"]
        assert sorted(v["rank"] for v in compat) == list(range(1, len(compat) + 1))
