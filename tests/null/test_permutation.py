# test_permutation.py: what the null shuffles, its seed, and that observed and permuted records go through
# the same functions (ranking-and-null.md C1-C3).
import pytest

from conftest import make_record, toy_cords
import pipeline.analysis as analysis
from pipeline.analysis import analyze_record, build_primary_views, record_job, run_jobs, summarize_null
from pipeline.load import Cord
from pipeline.nulls import N0, permute_cords, record_key, stream
from pipeline.rule import runs


def test_whole_cords_and_fixed_boundaries(control_cords):
    cords = list(control_cords)
    cords[8] = Cord(cords[8].order, cords[8].color, None, cords[8].group_id)  # a null value
    perm = permute_cords(cords, stream(7, N0, 0))
    assert sorted((c.color, -1 if c.value is None else c.value) for c in perm) == \
        sorted((c.color, -1 if c.value is None else c.value) for c in cords)  # color and value stay together
    assert sum(c.value is None for c in perm) == 1  # the null is moved, never filled
    assert [c.group_id for c in perm] == [c.group_id for c in cords]  # S1 boundaries stay at their positions
    assert [c.order for c in perm] == [c.order for c in cords]
    assert perm != tuple(cords)
    # S2 groups are recomputed from the shuffled colors
    assert runs([c.color for c in perm]) != runs([c.color for c in cords])


def test_seed_1549_reproducible_and_order_independent(control_cords):
    a = analyze_record((record_key("QU0001", 1), control_cords, 30))
    b = analyze_record((record_key("QU0001", 1), control_cords, 30))
    assert a["stats"] == b["stats"] and a["compat"] == b["compat"] and a["hard"] == b["hard"]
    recs = [make_record("QU0001", toy_cords()), make_record("QU0002", toy_cords(tail=250), 2, "KH0002"),
            make_record("QU0003", control_cords, 3, "KH0003")]

    def views_of(order):
        rs = [recs[i] for i in order]
        res = run_jobs([record_job(r, 20) for r in rs], workers=1)
        v = build_primary_views(rs, res, summarize_null(res, 20), {}, 20)
        return {(x["id"], x["segmentation"]): x for seg in v for x in v[seg]}

    assert views_of([0, 1, 2]) == views_of([2, 0, 1])
    perm = permute_cords(control_cords, stream(record_key("QU0001", 1), N0, 3))
    assert perm == permute_cords(control_cords, stream(record_key("QU0001", 1), N0, 3))
    assert perm != permute_cords(control_cords, stream(record_key("QU0001", 1), N0, 4))
    assert perm != permute_cords(control_cords, stream(record_key("QU0002", 1), N0, 3))


def test_same_functions_for_observed_and_permuted(monkeypatch, control_cords):
    calls = {"evaluate": [], "score": []}
    real_eval, real_score = analysis.evaluate, analysis.score_record

    def spy_eval(cords):
        calls["evaluate"].append(tuple(cords))
        return real_eval(cords)

    def spy_score(cords, seg, spec=None, verdict=None):
        calls["score"].append(tuple(cords))
        return real_score(cords, seg, verdict=verdict)

    monkeypatch.setattr(analysis, "evaluate", spy_eval)
    monkeypatch.setattr(analysis, "score_record", spy_score)
    analyze_record((1, control_cords, 4))
    assert calls["evaluate"][0] == tuple(control_cords)  # the observed record
    assert len(calls["evaluate"]) == 1 + 4 + 4  # observed + within-record null + harder null
    assert tuple(control_cords) in calls["score"]  # the observed record is scored by the same function
    assert len(calls["score"]) == 2 * (1 + 4 + 4)  # both segmentations


def test_chunks_give_the_same_result_as_one_call(control_cords):
    from pipeline.analysis import merge_chunks
    whole = analyze_record((9, control_cords, 50))
    parts = [analyze_record((9, control_cords, 50, lo, min(lo + 20, 50))) for lo in range(0, 50, 20)]
    merged = merge_chunks(parts)
    assert merged["stats"] == whole["stats"] and merged["hard"] == whole["hard"] and merged["compat"] == whole["compat"]
