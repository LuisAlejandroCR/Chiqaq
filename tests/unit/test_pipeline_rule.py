# test_pipeline_rule.py: unit tests of pipeline/rule.py against PREREGISTRO.md (control, G1-G4, order of not_evaluable).
import json
import random

import pytest
from pathlib import Path

from pipeline.load import Cord, cords_from_view
from pipeline.rule import (alternating_windows, evaluate, g2_ok, g3, recode, runs,
                           COMPATIBLE, NOT_COMPATIBLE, NOT_EVALUABLE)

FIXTURE = Path(__file__).resolve().parents[2] / "contracts" / "fixtures" / "valid" / "QU1001.json"


def control_cords():
    return cords_from_view(json.loads(FIXTURE.read_text(encoding="utf-8")))


def synthetic(stretch_values=(40,) * 6, tail=240, colors="XYXYXY", tail_color="Z", group_ids=True):
    """Six alternating one-cord groups plus one tail cord; a fully compatible toy record."""
    cords = [Cord(i + 1, colors[i], v, i + 1 if group_ids else None) for i, v in enumerate(stretch_values)]
    cords.append(Cord(7, tail_color, tail, 7 if group_ids else None))
    return cords


def test_control_is_compatible_under_s1_and_s2_and_strong():
    result = evaluate(control_cords())
    assert result.s1.status == COMPATIBLE
    assert result.s2.status == COMPATIBLE
    assert result.strong


def test_control_stretch_is_six_groups_within_the_block_tolerance():
    result = evaluate(control_cords())
    first, last = result.s2.window
    assert last - first + 1 == 6
    assert result.s2.block_diff <= 0.1


@pytest.mark.xfail(strict=True, reason="PREREGISTRO section 7: measured ~10.8 % compatible after 1000 permutations (seed 1549), above the 1 % cap; the gate is not tightened here")
def test_negative_control_permuted_control_is_rarely_compatible():
    cords = control_cords()
    rng = random.Random(1549)
    hits = {"S1": 0, "S2": 0}
    for _ in range(1000):
        shuffled = list(cords)
        rng.shuffle(shuffled)
        result = evaluate(shuffled)
        hits["S1"] += result.s1.status == COMPATIBLE
        hits["S2"] += result.s2.status == COMPATIBLE
    assert hits["S1"] <= 10 and hits["S2"] <= 10


def test_runs_skip_nulls_and_split_on_change():
    assert runs(["W", "W", "K", None, "K"]) == ((0, 1), (2, 2), (4, 4))


def test_color_pattern_is_one_unit_never_split():
    assert runs(["YB:W", "YB:W", "YB", "W"]) == ((0, 1), (2, 2), (3, 3))


def test_recode_is_per_record_order_of_first_appearance():
    assert recode(["W", "KB", "W", "AB"]) == [0, 1, 0, 2]


def test_alternation_needs_exactly_two_codes_and_never_a_specific_color():
    assert alternating_windows(["p", "q", "p", "q", "p", "q"]) == [0]
    assert alternating_windows(["p", "q", "p", "q", "p", "r"]) == []
    assert alternating_windows(["a", "p", "q", "p", "q", "p", "q"]) == [1]
    assert alternating_windows(["p", "q", "p", "q", "p"]) == []


def test_g2_threshold_is_seventy_percent():
    assert g2_ok([40] * 7 + [1] * 3)
    assert not g2_ok([40] * 6 + [1] * 4)
    assert not g2_ok([])


def test_g3_tolerance_edge_is_ten_percent_of_the_larger_block():
    assert g3([100, 90], {0})[0]
    assert not g3([100, 89], {0})[0]


def test_g3_residual_rescues_a_record_that_fails_without_it():
    ok, diff = g3([1000, 1500, 600, 300], {0})
    assert ok and diff < 0.1  # the 300 segment is removed as residual
    assert not g3([1000, 1500, 600, 500], {0})[0]  # 500 exceeds the 10 % residual cap


def test_g3_needs_a_second_non_empty_block():
    assert not g3([100], {0})[0]


def test_toy_record_is_compatible():
    result = evaluate(synthetic())
    assert (result.s1.status, result.s2.status) == (COMPATIBLE, COMPATIBLE)


def test_fewer_than_six_cords_is_not_compatible_and_empty_is_not_evaluable():
    assert evaluate(synthetic()[:5]).s2.status == NOT_COMPATIBLE
    empty = evaluate([])
    assert (empty.s2.status, empty.s2.reason) == (NOT_EVALUABLE, "no_level1_cords")


def test_g1_failure_wins_over_missing_values():
    cords = synthetic(colors="XYXYXX")
    cords[0] = Cord(1, "X", None, 1)
    assert evaluate(cords).s2.status == NOT_COMPATIBLE


def test_null_color_that_could_matter_is_color_missing():
    cords = synthetic()
    cords[6] = Cord(7, None, 240, 7)
    result = evaluate(cords)
    assert (result.s2.status, result.s2.reason) == (NOT_EVALUABLE, "color_missing")
    assert (result.s1.status, result.s1.reason) == (NOT_EVALUABLE, "color_missing")


def test_null_color_that_cannot_rescue_g1_is_not_compatible():
    cords = [Cord(i, "W", 40, i) for i in range(1, 8)] + [Cord(8, None, 40, 8)]
    assert evaluate(cords).s2.status == NOT_COMPATIBLE


def test_null_value_reasons_distinguish_stretch_and_block():
    in_stretch = synthetic()
    in_stretch[2] = Cord(3, "X", None, 3)
    tail = synthetic()
    tail[6] = Cord(7, "Z", None, 7)
    assert evaluate(in_stretch).s2.reason == "null_value_in_candidate_stretch"
    assert evaluate(tail).s2.reason == "null_value_in_block"
    assert evaluate(tail).s2.status == NOT_EVALUABLE


def test_missing_group_ids_make_only_s1_not_evaluable():
    result = evaluate(synthetic(group_ids=False))
    assert (result.s1.status, result.s1.reason) == (NOT_EVALUABLE, "no_group_ids")
    assert result.s2.status == COMPATIBLE
    assert not result.strong


def test_g2_failure_is_not_compatible():
    result = evaluate(synthetic(stretch_values=(41, 43, 47, 53, 59, 61), tail=324))
    assert (result.s1.status, result.s2.status) == (NOT_COMPATIBLE, NOT_COMPATIBLE)
