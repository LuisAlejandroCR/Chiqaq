# test_null_never_zero.py: a null value is never replaced by 0 in permutation, sums or score (ranking-and-null.md D4).
from conftest import toy_cords
from pipeline.export import build_view
from pipeline.load import Cord
from pipeline.nulls import N0, N2, permute_cords, permute_values, stream
from pipeline.rule import evaluate
from pipeline.score import score_record


def with_null_outside_stretch():
    cords = list(toy_cords())
    cords[6] = Cord(7, "Z", None, 7)  # the tail (outside the stretch) has an unknown value
    return tuple(cords)


def test_permutations_keep_nulls_as_nulls():
    cords = with_null_outside_stretch()
    for r in range(20):
        for perm in (permute_cords(cords, stream(1, N0, r)), permute_values(cords, stream(1, N2, r))):
            assert sum(c.value is None for c in perm) == 1
            assert 0 not in [c.value for c in perm]


def test_group_sums_and_score_stay_null():
    cords = with_null_outside_stretch()
    ev = evaluate(cords)
    view = build_view("QU0001", "KH0001", cords, ev, "S2", {})
    assert any(g["sum"] is None for g in view["groups"])  # a group sum holding a null is null
    sc = score_record(cords, "S2", verdict=ev.s2)
    assert sc.sum is None and sc.structure is not None  # sum needs every value; a null is never read as 0
