# test_bh.py: Benjamini-Hochberg with q = 0.05 over the evaluable records of one segmentation (ranking-and-null.md C5).
from types import SimpleNamespace

import pytest

from pipeline.analysis import summarize_null
from pipeline.rule import COMPATIBLE, NOT_COMPATIBLE, NOT_EVALUABLE, Verdict
from pipeline.stats import benjamini_hochberg


def test_known_vector_and_family():
    adjusted = benjamini_hochberg([0.01, 0.04, 0.03, 0.005])
    assert adjusted == pytest.approx([0.02, 0.04, 0.04, 0.02])
    assert all(a >= p and a <= 1 for a, p in zip(adjusted, [0.01, 0.04, 0.03, 0.005]))
    assert benjamini_hochberg([0.9, 0.8]) == pytest.approx([0.9, 0.9])
    # the family holds the evaluable records only: a not_evaluable record is never in it
    ev_ok = SimpleNamespace(s1=Verdict(NOT_COMPATIBLE), s2=Verdict(NOT_COMPATIBLE))
    ev_ne = SimpleNamespace(s1=Verdict(NOT_EVALUABLE, "color_missing"), s2=Verdict(NOT_EVALUABLE, "color_missing"))
    sc = SimpleNamespace(statistic=0.5)
    n = 9
    results = [
        {"evaluation": ev_ok, "scores": {"S1": sc, "S2": sc}, "stats": {"S1": [0.1] * n, "S2": [0.1] * n},
         "hard": {"S1": [0.1] * n, "S2": [0.1] * n}, "compat": {"S1": bytes(n), "S2": bytes(n)}},
        {"evaluation": ev_ne, "scores": {}, "stats": {}, "hard": {}, "compat": {"S1": bytes(n), "S2": bytes(n)}},
    ]
    ns = summarize_null(results, n)
    assert set(ns["S2"]["p_bh"]) == {0} and ns["S2"]["evaluable"] == 1
