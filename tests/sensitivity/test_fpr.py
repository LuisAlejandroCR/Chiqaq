# test_fpr.py: false positive rates per gate, with Clopper-Pearson intervals (docs/specs/sensitivity.md B1-B4).
import pytest

from pipeline.nulls import N0, N_REPLICATES, permute_cords, record_key, stream
from conftest import toy_cords
from pipeline.sensitivity import GATES, SEGMENTATIONS, _gate_rates, gate_stages, legacy_control_rate, null_counts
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
            assert {"value", "ci_low", "ci_high", "n_replicates", "successes", "trials", "not_evaluable"} <= set(r)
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
        # not evaluable replicates leave the conditional denominators (PREREGISTRO.md section 8)
        assert rates["G2|G1"]["trials"] == rates["G1"]["successes"] - rates["G2|G1"]["not_evaluable"]
        assert rates["G3|G1,G2"]["not_evaluable"] == 0
        assert rates["gate"]["not_evaluable"] == rates["G1"]["not_evaluable"] + rates["G2|G1"]["not_evaluable"]
        assert rates["G1"]["trials"] + rates["G1"]["not_evaluable"] == rates["gate"]["trials"]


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


def test_null_in_stretch_after_g1_is_not_evaluable_not_a_g2_failure():
    # alternating colors, so G1 passes; a null value inside the stretch makes the replicate not evaluable
    cords = toy_cords(stretch_values=(40, 40, None, 40, 40, 40))
    for seg in SEGMENTATIONS:
        g1, g2, g3, gate, ne_pre, ne_post = gate_stages(cords)[seg]
        assert (g1, ne_pre, ne_post) == (True, False, True)
        assert (g2, g3, gate) == (False, False, False)


def test_not_evaluable_replicates_leave_the_conditional_denominators():
    cords = toy_cords(stretch_values=(40, 40, None, 40, 40, 40))
    res = null_counts((7, cords, 60, {}, False))
    for seg in SEGMENTATIONS:
        # N2 keeps the colors, so every replicate passes G1 and then carries the null value
        c = res["counts"][("N2", "R0", seg)]
        assert c == [60, 0, 0, 0, 60, 0, 60]
        rates = _gate_rates(c, 60)
        assert (rates["G1"]["successes"], rates["G1"]["trials"]) == (60, 60)
        assert (rates["G2|G1"]["trials"], rates["G2|G1"]["not_evaluable"]) == (0, 60)
        assert (rates["gate"]["successes"], rates["gate"]["trials"], rates["gate"]["not_evaluable"]) == (0, 60, 60)
        # N0 moves the colors: replicates that fail G1 stay G1 failures; those that pass it are all not evaluable
        c = res["counts"][("N0", "R0", seg)]
        assert c[4] == 60 and c[5] == 0 and c[6] == c[0] > 0 and c[1] == c[2] == c[3] == 0
        assert _gate_rates(c, 60)["G2|G1"]["trials"] == 0
