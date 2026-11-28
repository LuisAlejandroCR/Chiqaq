# test_reproducible.py: two runs with seed 1549 write byte-identical files (docs/specs/sensitivity.md A6).
import json

from conftest import FIXTURE, sensitivity_records
from pipeline.load import cords_from_view
from pipeline.sensitivity import CHUNK, run_sensitivity


def test_two_runs_identical(tmp_path):
    control = cords_from_view(json.loads(FIXTURE.read_text(encoding="utf-8")))
    a, b = tmp_path / "a", tmp_path / "b"
    n = CHUNK + 5  # more than one chunk, so the run with two workers really splits each record
    run_sensitivity(sensitivity_records()[:4], control, a, n=n, workers=1, with_curves=False)
    run_sensitivity(sensitivity_records()[:4], control, b, n=n, workers=2, with_curves=False)
    names = sorted(p.name for p in (a / "sensitivity").iterdir())
    assert names == sorted(p.name for p in (b / "sensitivity").iterdir()) and "fpr.json" in names
    for name in names:
        assert (a / "sensitivity" / name).read_bytes() == (b / "sensitivity" / name).read_bytes()


def test_chunks_give_the_same_counts_as_one_call(control_cords):
    from pipeline.nulls import donor_pool, record_key
    from pipeline.sensitivity import merge_counts, null_counts
    recs = sensitivity_records()
    pool = donor_pool([(record_key(r.quipu_id, 1), r.cords) for r in recs if r.cords])
    whole = null_counts((5, control_cords, 30, pool, True))
    parts = [null_counts((5, control_cords, 30, pool, True, lo, min(lo + 12, 30))) for lo in range(0, 30, 12)]
    merged = merge_counts(parts)
    assert merged["counts"] == whole["counts"] and merged["stats"] == whole["stats"]
    assert merged["substitution"] == whole["substitution"]
