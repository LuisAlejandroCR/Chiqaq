# test_score.py: the four score components (ranking-and-null.md A1-A3), read on QU1001 and on toy records.
import pytest

from conftest import toy_cords
from pipeline.analysis import analyze_record
from pipeline.rule import evaluate
from pipeline.score import alternating_run, score_record, statistic_of


def test_four_components_equal_weights(control_cords):
    ev = evaluate(control_cords)
    for seg, verdict in (("S1", ev.s1), ("S2", ev.s2)):
        sc = score_record(control_cords, seg, verdict=verdict)
        assert set(sc.as_contract()) == {"sum", "structure", "color", "round"}
        assert all(v is None or 0 <= v <= 1 for v in sc.as_contract().values())
        known = [v for v in sc.as_contract().values() if v is not None]
        assert sc.statistic == pytest.approx(sum(known) / len(known))  # no weights
    res = analyze_record((1, control_cords, 5))
    assert res["scores"]["S2"].statistic == statistic_of(res["scores"]["S2"].components())


def test_qu1001_components(control_cords):
    ev = evaluate(control_cords)
    sc = score_record(control_cords, "S2", verdict=ev.s2)
    assert float(sc.sum) >= 0.94
    assert float(sc.color) == 1.0
    assert float(sc.round) == pytest.approx(0.80)


def test_structure_null_without_s1():
    cords = toy_cords(group_ids=False)
    ev = evaluate(cords)
    sc = score_record(cords, "S2", verdict=ev.s2)
    assert sc.structure is None
    rest = [sc.sum, sc.color, sc.round]
    assert None not in rest
    assert sc.statistic == pytest.approx(float(sum(rest) / 3))


def test_a_null_component_is_never_read_as_zero():
    assert statistic_of((None, None, None, None)) == 0.0
    assert statistic_of((None, None, 1, None)) == 1.0


def test_color_component_counts_the_longest_alternating_run_capped_at_six():
    assert alternating_run(list("ABABAB")) == 6
    assert alternating_run(list("AABAB")) == 4
    assert alternating_run(list("ABCAB")) == 2
    toy = toy_cords(colors="XYXYXX")
    sc = score_record(toy, "S2", verdict=evaluate(toy).s2)
    assert float(sc.color) == pytest.approx(5 / 6)
