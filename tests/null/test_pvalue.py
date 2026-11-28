# test_pvalue.py: the empirical p of the within-record null (ranking-and-null.md C4).
from pipeline.stats import empirical_p


def test_plus_one_formula():
    permuted = [0.1] * 1000
    assert empirical_p(0.5, permuted) == 1 / 1001  # never 0
    assert empirical_p(0.1, permuted) == 1.0  # ties count as >= observed
    assert empirical_p(0.5, [0.5] * 10 + [0.1] * 990) == 11 / 1001
