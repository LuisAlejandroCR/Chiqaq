# test_fpr.py: false positive rates per gate, with Clopper-Pearson intervals (docs/specs/sensitivity.md B1-B4).
import pytest

from pipeline.nulls import N0, N_REPLICATES, permute_cords, record_key, stream
from pipeline.sensitivity import GATES, SEGMENTATIONS, gate_stages, legacy_control_rate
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


def test_legacy_control_reproduces_reported_rates(control_cords):
    # the procedure of Amendment 1 verbatim (random.Random(1549), 1000 shuffles of the cord list, the S1 group id
    # travelling with its cord); it is not the section 6 null (PREREGISTRO.md, Erratum 1)
    legacy = legacy_control_rate(control_cords)
    assert (legacy["S1"]["successes"], legacy["S2"]["successes"]) == (107, 108)
    assert (legacy["S1"]["value"], legacy["S2"]["value"]) == (0.107, 0.108)


def test_n0_gives_section6_rates(control_cords):
    # N0 is the section 6 null (group ids fixed, one stream per record and replicate): Erratum 1 figures
    key = record_key("QU1001", 0)
    hits = {seg: 0 for seg in SEGMENTATIONS}
    for r in range(N_REPLICATES):
        st = gate_stages(permute_cords(control_cords, stream(key, N0, r)))
        for seg in SEGMENTATIONS:
            hits[seg] += st[seg][3]
    assert N_REPLICATES == 1000
    assert (hits["S1"], hits["S2"]) == (61, 102)
