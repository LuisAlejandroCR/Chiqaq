# test_validate_functions.py: one-by-one tests of contracts/validate.py (check, semantic_errors,
# main) using small views derived from the valid fixtures.
import copy
import json

import pytest

from conftest import FIXTURES, check_bytes, check_view
from contracts import validate


def cords(*values):
    return [
        {"order": i + 1, "color": "W", "rgb": None, "value": v, "group_s1": None, "group_s2": None}
        for i, v in enumerate(values)
    ]


def group(lo, hi, total, seg="S1"):
    return {"seg": seg, "from": lo, "to": hi, "sum": total}


def view(cord_list, groups, null=None):
    return {"cords": cord_list, "groups": groups, "null": null}


# semantic_errors -------------------------------------------------------------------------

def test_semantic_clean_view_has_no_errors():
    assert validate.semantic_errors(view(cords(1, 2, 3), [group(1, 3, 6)])) == []


def test_semantic_orders_must_increase():
    v = view(cords(1, 2), [])
    v["cords"][1]["order"] = 1
    assert validate.semantic_errors(v) == ["cord orders must be strictly increasing"]


def test_semantic_orders_descending_rejected():
    v = view(cords(1, 2), [])
    v["cords"][0]["order"], v["cords"][1]["order"] = 2, 1
    assert "cord orders must be strictly increasing" in validate.semantic_errors(v)


def test_semantic_gaps_in_orders_are_allowed():
    v = view(cords(1, 2), [group(1, 9, 3)])
    v["cords"][1]["order"] = 9
    assert validate.semantic_errors(v) == []


def test_semantic_group_sum_mismatch():
    errs = validate.semantic_errors(view(cords(1, 2, 3), [group(1, 3, 7)]))
    assert errs == ["group S1 1-3: sum 7 != 6"]


def test_semantic_null_cord_makes_group_sum_null():
    assert validate.semantic_errors(view(cords(1, None, 3), [group(1, 3, None)])) == []


def test_semantic_null_cord_never_counts_as_zero():
    errs = validate.semantic_errors(view(cords(1, None, 3), [group(1, 3, 4)]))
    assert errs == ["group S1 1-3: sum 4 != None"]


def test_semantic_complete_group_cannot_be_null():
    errs = validate.semantic_errors(view(cords(1, 2), [group(1, 2, None)]))
    assert errs == ["group S1 1-2: sum None != 3"]


def test_semantic_zero_values_sum_to_zero_not_null():
    assert validate.semantic_errors(view(cords(0, 0), [group(1, 2, 0)])) == []


def test_semantic_group_from_after_to():
    errs = validate.semantic_errors(view(cords(1, 2), [group(2, 1, 3)]))
    assert errs == ["group S1 2-1: from > to"]


def test_semantic_group_without_cords():
    errs = validate.semantic_errors(view(cords(1, 2), [group(5, 6, 0)]))
    assert errs == ["group S1 5-6: no cords in range"]


def test_semantic_group_range_is_inclusive():
    assert validate.semantic_errors(view(cords(5, 7), [group(2, 2, 7)])) == []


def test_semantic_reports_each_bad_group():
    errs = validate.semantic_errors(view(cords(1, 2), [group(1, 1, 9), group(2, 2, 9, "S2")]))
    assert len(errs) == 2


def test_semantic_bins_must_sum_to_n():
    nul = {"n": 10, "bins": [4, 5]}
    assert validate.semantic_errors(view(cords(1), [], nul)) == ["null.bins sum 9 != null.n 10"]


def test_semantic_bins_matching_n_pass():
    assert validate.semantic_errors(view(cords(1), [], {"n": 9, "bins": [4, 5]})) == []


def test_semantic_null_summary_none_is_skipped():
    assert validate.semantic_errors(view(cords(1), [], None)) == []


# check ----------------------------------------------------------------------------------

def test_check_accepts_valid_view(valid_view):
    assert check_view(valid_view) == []


def test_check_reports_not_json(tmp_path):
    f = tmp_path / "bad.json"
    f.write_text("{not json", encoding="utf-8")
    errs = validate.check(f)
    assert len(errs) == 1 and errs[0].startswith("not JSON")


def test_check_empty_file_is_not_json(tmp_path):
    f = tmp_path / "empty.json"
    f.write_text("", encoding="utf-8")
    assert validate.check(f)[0].startswith("not JSON")


@pytest.mark.parametrize("payload", ["[]", "null", "42", '"text"', "true"])
def test_check_non_object_root_is_rejected(tmp_path, payload):
    f = tmp_path / "root.json"
    f.write_text(payload, encoding="utf-8")
    assert validate.check(f) != []


def test_check_reports_path_of_schema_error(valid_view):
    valid_view["cords"][0]["value"] = -5
    assert any(e.startswith("cords/0/value") for e in check_view(valid_view))


def test_check_root_error_uses_root_marker(valid_view):
    del valid_view["id"]
    assert any(e.startswith("<root>") for e in check_view(valid_view))


def test_check_semantic_rules_run_only_after_schema_passes(valid_view):
    valid_view["groups"][0]["sum"] += 1
    valid_view["status"] = "maybe"
    errs = check_view(valid_view)
    assert errs and not any("sum" in e and "!=" in e for e in errs)


def test_check_does_not_mutate_the_file(valid_view, tmp_path):
    f = tmp_path / "v.json"
    f.write_text(json.dumps(valid_view), encoding="utf-8")
    before = f.read_bytes()
    validate.check(f)
    assert f.read_bytes() == before


@pytest.mark.xfail(strict=True, raises=UnicodeDecodeError, reason="check() does not catch undecodable bytes: a non-UTF-8 file raises instead of returning an error")
def test_check_non_utf8_file_returns_errors():
    assert check_bytes(b"\xff\xfe\x00{") != []


@pytest.mark.xfail(strict=True, raises=FileNotFoundError, reason="check() does not catch a missing file: the CLI aborts with a traceback")
def test_check_missing_file_returns_errors(tmp_path):
    assert validate.check(tmp_path / "missing.json") != []


# main -----------------------------------------------------------------------------------

def test_main_with_valid_file_exits_zero(capsys):
    assert validate.main([str(FIXTURES / "valid" / "QU1001.json")]) == 0
    assert capsys.readouterr().out.startswith("PASS")


def test_main_with_invalid_file_exits_one(capsys):
    assert validate.main([str(FIXTURES / "invalid" / "value_negative.json")]) == 1
    assert capsys.readouterr().out.startswith("FAIL")


def test_main_with_mixed_files_exits_one():
    files = [str(FIXTURES / "valid" / "QU1001.json"), str(FIXTURES / "invalid" / "value_negative.json")]
    assert validate.main(files) == 1


def test_main_default_run_lists_every_fixture(capsys):
    validate.main([])
    out = capsys.readouterr().out
    assert out.count("OK  ") == 17 and "BAD " not in out


def test_main_flags_a_fixture_that_is_judged_wrongly(monkeypatch, capsys):
    monkeypatch.setattr(validate, "check", lambda p: [] if "invalid" in str(p) else ["boom"])
    assert validate.main([]) == 1
    assert "BAD " in capsys.readouterr().out


def test_schema_file_is_a_valid_draft_2020_12_schema():
    validate.Draft202012Validator.check_schema(validate.SCHEMA)


def test_validator_does_not_modify_its_input(valid_view):
    before = copy.deepcopy(valid_view)
    check_view(valid_view)
    assert valid_view == before
