# test_threshold.py: p99 of the QU1001 score under N0 and N2 (docs/specs/sensitivity.md C1).
import pytest

from pipeline.analysis import statistic
from pipeline.nulls import N0, N2, permute_cords, permute_values, record_key, stream
from pipeline.stats import percentile


def test_p99_and_observed(sens_run, control_cords):
    thr = sens_run["files"]["threshold.json"]
    n = sens_run["n"]
    key = record_key("QU1001", 0)
    for null, fn, code in (("N0", permute_cords, N0), ("N2", permute_values, N2)):
        for seg in ("S1", "S2"):
            d = thr["nulls"][null][seg]
            vals = [statistic(fn(control_cords, stream(key, code, r)), seg) for r in range(n)]
            assert d["n_replicates"] == n
            assert d["p99"] == pytest.approx(percentile(vals, 99))
            assert d["observed"] == statistic(control_cords, seg)


def test_percentile_is_linear_interpolation():
    assert percentile([1, 2, 3, 4], 99) == pytest.approx(3.97)
    assert percentile([5], 99) == 5
