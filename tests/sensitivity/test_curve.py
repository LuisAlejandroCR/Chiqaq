# test_curve.py: degradation of QU1001 by swaps and by noise (docs/specs/sensitivity.md E1-E3).
from collections import Counter

from pipeline.nulls import SWAPS, noisy_values, record_key, stream, swap_cords


def test_swaps_levels(sens_run):
    levels = sens_run["files"]["curve_swaps.json"]["levels"]
    assert [lv["k"] for lv in levels] == list(range(14))
    for lv in levels:
        assert lv["replicates"] == 200
        for seg, d in lv["segmentations"].items():
            assert {"fraction_compatible", "ci_low", "ci_high", "mean_score", "mean_score_ci_low", "mean_score_ci_high"} <= set(d)
            assert d["ci_low"] <= d["fraction_compatible"] <= d["ci_high"]
    assert all(levels[0]["segmentations"][s]["fraction_compatible"] == 1.0 for s in ("S1", "S2"))


def test_noise_levels(sens_run):
    levels = sens_run["files"]["curve_noise.json"]["levels"]
    assert [lv["e_percent"] for lv in levels] == [0, 2.5, 5, 10, 20, 40]
    for lv in levels:
        assert lv["replicates"] == 200
    assert all(levels[0]["segmentations"][s]["fraction_compatible"] == 1.0 for s in ("S1", "S2"))
    for lv in levels[1:]:  # a factor in 1 +/- e without rounding leaves non-integer values
        for d in lv["segmentations"].values():
            assert 0 <= d["mean_score"] <= 1


def test_swap_replicate_invariants(control_cords):
    key = record_key("QU1001", 0)
    for k in range(14):
        rep = swap_cords(control_cords, k, stream(key, SWAPS, 0, salt=k))
        assert Counter(c.color for c in rep) == Counter(c.color for c in control_cords)
        assert Counter(c.value for c in rep) == Counter(c.value for c in control_cords)
        moved = sum((a.color, a.value) != (b.color, b.value) for a, b in zip(rep, control_cords))
        assert moved <= 2 * k
        assert [c.group_id for c in rep] == [c.group_id for c in control_cords]
    noisy = noisy_values(control_cords, 0.1, stream(key, 5, 0))
    assert all(abs(n.value / c.value - 1) <= 0.1 + 1e-12 for n, c in zip(noisy, control_cords))
