# test_baseline_reported.py: the empirical negative control, the chance baseline of the global test (ranking-and-null.md D3).
from conftest import make_record, toy_cords
from pipeline.analysis import primary_summary, record_job, run_jobs, summarize_null


def test_baseline_is_reported_next_to_the_observed_count():
    recs = [make_record(f"QU000{i}", toy_cords(tail=240 + i), 1, "KH0001") for i in range(1, 4)]
    n = 25
    results = run_jobs([record_job(r, n) for r in recs], workers=1)
    block = primary_summary(results, summarize_null(results, n), {i: (r.quipu_id, r.kh) for i, r in enumerate(recs)}, n)
    for seg in ("S1", "S2"):
        s = block["segmentations"][seg]
        assert s["observed_compatible"] == 3
        assert set(s["chance_baseline"]) == {"mean", "max", "replicates"} and s["chance_baseline"]["replicates"] == n
        assert 0 <= s["chance_baseline"]["mean"] <= s["chance_baseline"]["max"] <= 3
        assert 1 / (n + 1) <= s["p_global"] <= 1
