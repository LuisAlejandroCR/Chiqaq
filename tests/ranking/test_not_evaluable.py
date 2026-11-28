# test_not_evaluable.py: a not_evaluable record has no score, no null and no rank (ranking-and-null.md A4).
from conftest import make_record, toy_cords
from pipeline.analysis import build_primary_views, record_job, run_jobs, summarize_null
from pipeline.export import write_view
from pipeline.load import Cord


def test_not_evaluable_view_has_null_score_null_and_rank(tmp_path, validate):
    cords = list(toy_cords())
    cords[6] = Cord(7, None, 240, 7)  # color_missing
    rec = make_record("QU0001", cords)
    results = run_jobs([record_job(rec, 5)], workers=1)
    ns = summarize_null(results, 5)
    views = build_primary_views([rec], results, ns, {}, 5)
    for seg in ("S1", "S2"):
        v = views[seg][0]
        assert v["status"] == "not_evaluable" and v["reason"]
        assert (v["score"], v["null"], v["rank"]) == (None, None, None)
        assert validate.check(write_view(tmp_path, v)) == []
    assert ns["S2"]["evaluable"] == 0
