# test_contract_fields.py: the `null` block written for an evaluable view (ranking-and-null.md C6).
from conftest import make_record, toy_cords
from pipeline.analysis import build_primary_views, record_job, run_jobs, summarize_null
from pipeline.export import write_view
from pipeline.stats import benjamini_hochberg


def test_null_block_fields_and_validation(tmp_path, validate, control_cords):
    recs = [make_record("QU0001", toy_cords()), make_record("QU0002", control_cords, 1, "KH0002")]
    n = 40
    results = run_jobs([record_job(r, n) for r in recs], workers=1)
    ns = summarize_null(results, n)
    views = build_primary_views(recs, results, ns, {}, n)
    for seg in ("S1", "S2"):
        ps = [ns[seg]["p"][i] for i in sorted(ns[seg]["p"])]
        bh = benjamini_hochberg(ps)
        for i, v in enumerate(views[seg]):
            block = v["null"]
            assert block["n"] == n and len(block["bins"]) == 20 and sum(block["bins"]) == n
            assert block["observed"] == results[i]["scores"][seg].statistic
            assert block["p"] == ns[seg]["p"][i] and block["p_bh"] == bh[i]
            assert block["p"] >= 1 / (n + 1)
            assert validate.check(write_view(tmp_path, v)) == []
