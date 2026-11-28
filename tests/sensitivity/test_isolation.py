# test_isolation.py: the sensitivity run never changes a primary view (docs/specs/sensitivity.md C2, F4).
import hashlib
import json

from conftest import make_record, sensitivity_records
from pipeline.analysis import build_primary_views, record_job, run_jobs, summarize_null
from pipeline.export import write_view
from pipeline.sensitivity import run_sensitivity


def test_primary_views_unchanged(tmp_path, validate, control_cords):
    recs = sensitivity_records()[:3]
    results = run_jobs([record_job(r, 10) for r in recs], workers=1)
    views = build_primary_views(recs, results, summarize_null(results, 10), {}, 10)
    paths = [write_view(tmp_path, v) for seg in views for v in views[seg]]
    before = {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}
    run_sensitivity(recs, control_cords, tmp_path, n=6, workers=1, with_curves=False)
    after = {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}
    assert before == after
    assert all(validate.check(p) == [] for p in paths)
    for p in paths:
        v = json.loads(p.read_text(encoding="utf-8"))
        assert {"status", "rank"} <= set(v) and (v["null"] is None or {"p", "p_bh"} <= set(v["null"]))
