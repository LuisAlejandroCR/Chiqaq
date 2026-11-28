# test_view_invariants.py: properties that must always hold for a khipu view. Each property is
# checked on every valid fixture (computed here, independent of validate.py) and again as a
# rejection test: a view that breaks the property must not pass the validator.
import copy

import pytest

from conftest import VALID_FILES, check_view, load

VIEWS = [pytest.param(load(p), id=p.stem) for p in VALID_FILES]


def group_values(view, g):
    return [c["value"] for c in view["cords"] if g["from"] <= c["order"] <= g["to"]]


# null is never zero ----------------------------------------------------------------------

@pytest.mark.parametrize("view", VIEWS)
def test_null_value_is_not_coerced_to_zero(view):
    """A null cord has value None, never 0, and a zero is only kept where the source said 0."""
    for c in view["cords"]:
        assert c["value"] is None or (isinstance(c["value"], int) and c["value"] >= 0)
        assert c["value"] != "" and c["value"] is not False


@pytest.mark.parametrize("view", VIEWS)
def test_group_sum_is_sum_of_cords_or_null(view):
    for g in view["groups"]:
        values = group_values(view, g)
        assert values, "a group must cover at least one cord"
        expected = None if any(v is None for v in values) else sum(values)
        assert g["sum"] == expected


@pytest.mark.parametrize("view", VIEWS)
def test_group_with_a_null_cord_has_null_sum(view):
    for g in view["groups"]:
        if any(v is None for v in group_values(view, g)):
            assert g["sum"] is None


def test_null_cord_imputed_as_zero_is_rejected(valid_view):
    valid_view["cords"][1]["value"] = None  # group 1-4 still reports the old number
    assert check_view(valid_view)


def test_null_cord_with_null_group_sum_is_accepted(valid_view):
    valid_view["cords"][1]["value"] = None
    for g in valid_view["groups"]:
        if g["from"] <= 2 <= g["to"]:
            g["sum"] = None
    assert check_view(valid_view) == []


def test_null_cord_rewritten_as_zero_with_old_sum_is_rejected(valid_view):
    # zero is a real value: sums that assumed null == 0 no longer match once it is data
    original = copy.deepcopy(valid_view)
    valid_view["cords"][0]["value"] = 0
    assert check_view(original) == []
    assert check_view(valid_view)


def test_group_sum_off_by_any_amount_is_rejected(valid_view):
    for delta in (-360, -1, 1, 7, 1000):
        v = copy.deepcopy(valid_view)
        v["groups"][0]["sum"] += delta
        assert check_view(v), delta


# null summary: bins and probabilities ----------------------------------------------------

@pytest.mark.parametrize("view", VIEWS)
def test_bins_sum_to_n(view):
    nul = view["null"]
    if nul is not None:
        assert sum(nul["bins"]) == nul["n"] and nul["n"] >= 1
        assert all(isinstance(b, int) and b >= 0 for b in nul["bins"])


def test_bins_not_summing_to_n_are_rejected(valid_view):
    for delta in (-1, 1, 50):
        v = copy.deepcopy(valid_view)
        v["null"]["bins"][0] += delta
        assert check_view(v), delta


@pytest.mark.parametrize("view", VIEWS)
def test_p_and_p_bh_are_probabilities(view):
    if view["null"] is not None:
        assert 0 <= view["null"]["p"] <= 1
        assert 0 <= view["null"]["p_bh"] <= 1


@pytest.mark.parametrize("field", ["p", "p_bh"])
@pytest.mark.parametrize("bad", [-0.001, 1.001, 2, -1, 100])
def test_probability_outside_unit_interval_is_rejected(valid_view, field, bad):
    valid_view["null"][field] = bad
    assert check_view(valid_view)


@pytest.mark.parametrize("field", ["p", "p_bh"])
@pytest.mark.parametrize("edge", [0, 1, 0.0, 1.0])
def test_probability_edges_are_accepted(valid_view, field, edge):
    valid_view["null"][field] = edge
    assert check_view(valid_view) == []


@pytest.mark.parametrize("view", VIEWS)
def test_score_components_are_unit_or_null(view):
    if view["score"] is not None:
        for v in view["score"].values():
            assert v is None or 0 <= v <= 1


# not_evaluable -------------------------------------------------------------------------

@pytest.mark.parametrize("view", VIEWS)
def test_not_evaluable_has_reason_and_no_rank_score_null(view):
    if view["status"] == "not_evaluable":
        assert isinstance(view["reason"], str) and view["reason"]
        assert view["rank"] is None and view["score"] is None and view["null"] is None
    else:
        assert view["reason"] is None


@pytest.mark.parametrize("field,value", [
    ("rank", 1),
    ("score", {"sum": 0.1, "structure": 0.1, "color": 0.1, "round": 0.1}),
    ("null", {"n": 1, "bins": [1], "observed": 0, "p": 0.5, "p_bh": 0.5}),
])
def test_not_evaluable_with_rank_score_or_null_is_rejected(not_evaluable_view, field, value):
    assert check_view(not_evaluable_view) == []
    not_evaluable_view[field] = value
    assert check_view(not_evaluable_view)


@pytest.mark.parametrize("reason", [None, ""])
def test_not_evaluable_needs_a_non_empty_reason(not_evaluable_view, reason):
    not_evaluable_view["reason"] = reason
    assert check_view(not_evaluable_view)


@pytest.mark.parametrize("status", ["compatible", "not_compatible"])
def test_evaluable_status_must_not_carry_a_reason(valid_view, status):
    valid_view["status"] = status
    valid_view["reason"] = "anything"
    assert check_view(valid_view)


# cord order ------------------------------------------------------------------------------

@pytest.mark.parametrize("view", VIEWS)
def test_cord_orders_are_unique_and_increasing(view):
    orders = [c["order"] for c in view["cords"]]
    assert len(set(orders)) == len(orders)
    assert orders == sorted(orders)
    assert all(isinstance(o, int) and o >= 1 for o in orders)


@pytest.mark.parametrize("view", VIEWS)
def test_cord_orders_start_at_one_and_are_contiguous(view):
    """The fixtures number cords 1..n with no gaps (the contract itself only requires increasing)."""
    assert [c["order"] for c in view["cords"]] == list(range(1, len(view["cords"]) + 1))


def test_duplicate_order_is_rejected(valid_view):
    valid_view["cords"][1]["order"] = valid_view["cords"][0]["order"]
    assert check_view(valid_view)


def test_swapped_orders_are_rejected(valid_view):
    valid_view["cords"][0], valid_view["cords"][1] = valid_view["cords"][1], valid_view["cords"][0]
    assert check_view(valid_view)


def test_reversed_cord_list_is_rejected(valid_view):
    valid_view["cords"].reverse()
    assert check_view(valid_view)


def test_order_zero_or_negative_is_rejected(valid_view):
    for bad in (0, -1):
        v = copy.deepcopy(valid_view)
        v["cords"][0]["order"] = bad
        assert check_view(v), bad


# colour and identity ---------------------------------------------------------------------

@pytest.mark.parametrize("view", VIEWS)
def test_rgb_channels_are_bytes(view):
    for c in view["cords"]:
        rgb = c["rgb"]
        if rgb is None:
            continue
        triples = [rgb] if isinstance(rgb[0], int) else rgb
        for t in triples:
            assert len(t) == 3 and all(0 <= ch <= 255 for ch in t)


@pytest.mark.parametrize("view", VIEWS)
def test_placeholder_flag_matches_id(view):
    assert view["id"].startswith("PLACEHOLDER-") == view["placeholder"]


def test_placeholder_flag_and_id_must_agree(valid_view):
    for flag, ident in ((True, "QU1001"), (False, "PLACEHOLDER-X")):
        v = copy.deepcopy(valid_view)
        v["placeholder"], v["id"] = flag, ident
        assert check_view(v), (flag, ident)


# the suite must be able to fail ------------------------------------------------------------

def test_a_validator_without_semantic_rules_is_caught(valid_view, monkeypatch):
    """Control: with the semantic layer disabled the imputed-null view slips through, so the
    rejection tests above would fail against such a validator."""
    from contracts import validate

    valid_view["cords"][1]["value"] = None
    assert check_view(valid_view)
    monkeypatch.setattr(validate, "semantic_errors", lambda v: [])
    assert check_view(valid_view) == []
