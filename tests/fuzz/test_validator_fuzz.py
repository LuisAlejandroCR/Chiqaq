# test_validator_fuzz.py: hypothesis fuzzing of contracts/validate.py with a fixed seed. Random
# valid views must be accepted, every single-rule mutation must be rejected, and no input
# (valid, mutated or arbitrary JSON) may raise an uncontrolled exception.
import json

from hypothesis import HealthCheck, given, settings, strategies as st

from conftest import check_bytes, check_view
from khipu_strategies import MUTATIONS, mutated_views, valid_views

FUZZ = settings(
    derandomize=True,  # fixed seed: the same examples on every run
    max_examples=200,
    deadline=None,
    database=None,
    suppress_health_check=[HealthCheck.too_slow, HealthCheck.filter_too_much],
)

JSON_LEAF = st.one_of(
    st.none(), st.booleans(), st.integers(-10**6, 10**6), st.floats(allow_nan=False),
    st.text(max_size=12),
)
ARBITRARY_JSON = st.recursive(
    JSON_LEAF,
    lambda inner: st.one_of(
        st.lists(inner, max_size=4), st.dictionaries(st.text(max_size=8), inner, max_size=5)
    ),
    max_leaves=25,
)


@FUZZ
@given(valid_views())
def test_every_generated_valid_view_is_accepted(view):
    assert check_view(view) == []


@FUZZ
@given(mutated_views())
def test_every_single_rule_mutation_is_rejected(case):
    name, view = case
    assert check_view(view), f"mutation {name} was accepted"


@FUZZ
@given(valid_views(), st.sampled_from(sorted(MUTATIONS)))
def test_mutation_only_ever_returns_errors_never_raises(view, name):
    broken = MUTATIONS[name](view)
    if broken is not None:
        assert isinstance(check_view(broken), list)


@FUZZ
@given(ARBITRARY_JSON)
def test_arbitrary_json_never_raises_and_is_rejected(payload):
    # a bare scalar/list/dict of random content cannot be a khipu view
    assert check_view(payload)


@FUZZ
@given(st.text(max_size=60))
def test_arbitrary_text_never_raises(text):
    assert isinstance(check_bytes(text.encode("utf-8", "surrogatepass")), list)


@FUZZ
@given(valid_views(), st.integers(min_value=0, max_value=10**4))
def test_truncated_json_is_reported_not_raised(view, cut):
    raw = json.dumps(view).encode("utf-8")
    cut = cut % len(raw)
    errors = check_bytes(raw[:cut])
    assert errors, "a strict prefix of a JSON object is never a complete view"


@FUZZ
@given(valid_views())
def test_acceptance_is_deterministic(view):
    assert check_view(view) == check_view(view)


@FUZZ
@given(valid_views())
def test_dropping_any_required_key_is_rejected(view):
    for key in list(view):
        if key == "segmentation":
            continue
        broken = {k: v for k, v in view.items() if k != key}
        assert check_view(broken), key
