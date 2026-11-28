# test_fpr.py: false positive rates per gate, with Clopper-Pearson intervals (docs/specs/sensitivity.md B1-B4).
import pytest

from pipeline.sensitivity import GATES, legacy_control_rate
from pipeline.stats import clopper_pearson


def rate_dicts(files):
    for null, entry in files["fpr.json"]["nulls"].items():
        for subject, segs in entry["subjects"].items():
            for seg, data in segs.items():
                yield null, subject, seg, data


def test_rates_complete(sens_run):
    files = sens_run["files"]
    assert set(files["fpr.json"]["nulls"]) == {"N0", "N1", "N2", "N3"}
    for null, subject, seg, data in rate_dicts(files):
        assert list(data["rates"]) == list(GATES)
        for gate, r in data["rates"].items():
            assert {"value", "ci_low", "ci_high", "n_replicates", "successes", "trials"} <= set(r)
            assert r["n_replicates"] == sens_run["n"]
    assert set(files["fpr.json"]["nulls"]["N0"]["subjects"]) == {"QU1001", "corpus"}


def test_rates_consistent(sens_run):
    for null, subject, seg, data in rate_dicts(sens_run["files"]):
        rates = data["rates"]
        for r in rates.values():
            if r["trials"]:
                assert r["value"] == pytest.approx(r["successes"] / r["trials"], abs=1e-12)
                assert 0 <= r["ci_low"] <= r["value"] <= r["ci_high"] <= 1
                assert (r["ci_low"], r["ci_high"]) == pytest.approx(clopper_pearson(r["successes"], r["trials"]))
        assert rates["gate"]["successes"] <= rates["G3|G1,G2"]["successes"]
        assert rates["G3|G1,G2"]["trials"] == rates["G2|G1"]["successes"]
        assert rates["G2|G1"]["trials"] == rates["G1"]["successes"]


def test_corpus_distribution(sens_run):
    files = sens_run["files"]
    corpus = files["fpr.json"]["nulls"]["N0"]["subjects"]["corpus"]["S2"]
    assert corpus["evaluable_records"] == 4  # of 7: the empty record, the null color and the null value are not evaluable
    assert corpus["not_evaluable_records"] == 3
    assert corpus["mean_over_evaluable_records"]["gate"] == pytest.approx(corpus["rates"]["gate"]["value"])
    dist = corpus["per_record_distribution"]["gate"]
    assert {"p05", "p50", "p95", "max", "records"} <= set(dist) and dist["records"] == 4


def test_n0_reproduces_failed_control(control_cords):
    # the preregistered procedure verbatim (random.Random(1549), 1000 shuffles of the cord list)
    legacy = legacy_control_rate(control_cords)
    assert (legacy["S1"]["successes"], legacy["S2"]["successes"]) == (107, 108)
    assert (legacy["S1"]["value"], legacy["S2"]["value"]) == (0.107, 0.108)
