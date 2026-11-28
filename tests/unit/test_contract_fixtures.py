# test_contract_fixtures.py: every valid fixture is accepted and every invalid fixture is rejected
# for the reason its file name states (contracts/fixtures/{valid,invalid}).
import pytest

from conftest import INVALID_FILES, VALID_FILES
from contracts import validate

# invalid fixture name -> text that must appear in at least one reported error
EXPECTED_REASON = {
    "compatible_with_reason_set": "reason",
    "duplicate_cord_order": "strictly increasing",
    "group_sum_does_not_match_cords": "sum 999 != 360",
    "not_evaluable_with_rank": "rank",
    "not_evaluable_without_reason": "reason",
    "null_cord_summed_as_zero": "sum 300 != None",
    "p_value_above_one": "null",
    "placeholder_false_with_placeholder_id": "id",
    "placeholder_flag_missing": "'placeholder' is a required property",
    "rgb_channel_out_of_range": "rgb",
    "status_not_in_enum": "status",
    "value_empty_string_instead_of_null": "value",
    "value_negative": "less than the minimum",
}


def test_fixture_folders_are_not_empty():
    assert VALID_FILES and INVALID_FILES


@pytest.mark.parametrize("path", VALID_FILES, ids=lambda p: p.stem)
def test_valid_fixture_is_accepted(path):
    assert validate.check(path) == []


@pytest.mark.parametrize("path", INVALID_FILES, ids=lambda p: p.stem)
def test_invalid_fixture_is_rejected(path):
    assert validate.check(path) != []


@pytest.mark.parametrize("path", INVALID_FILES, ids=lambda p: p.stem)
def test_invalid_fixture_is_rejected_for_its_named_reason(path):
    assert path.stem in EXPECTED_REASON, "new invalid fixture needs an entry in EXPECTED_REASON"
    errors = validate.check(path)
    assert any(EXPECTED_REASON[path.stem] in e for e in errors), errors


def test_every_expected_reason_has_a_fixture():
    assert set(EXPECTED_REASON) == {p.stem for p in INVALID_FILES}


def test_fixture_run_exits_zero(capsys):
    assert validate.main([]) == 0
    assert "RESULT: PASS" in capsys.readouterr().out
