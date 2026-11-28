# test_negative.py: synthetic negative control, 1000 permutations of QU1001 (ranking-and-null.md D2).
import pytest

from pipeline.nulls import N0, permute_cords, record_key, stream
from pipeline.rule import COMPATIBLE, evaluate


@pytest.mark.xfail(strict=True, reason="PREREGISTRO Amendment 1 and Erratum 1: under the section 6 null the control fails "
                   "(S1 61/1000 = 6.1 %, S2 102/1000 = 10.2 %, against 1 %); the gate is not tightened, the result is "
                   "reported as obtained")
def test_permuted_control_is_compatible_in_at_most_one_percent(control_cords):
    key = record_key("QU1001", 0)
    hits = {"S1": 0, "S2": 0}
    for r in range(1000):
        ev = evaluate(permute_cords(control_cords, stream(key, N0, r)))
        hits["S1"] += ev.s1.status == COMPATIBLE
        hits["S2"] += ev.s2.status == COMPATIBLE
    assert hits["S1"] <= 10 and hits["S2"] <= 10
