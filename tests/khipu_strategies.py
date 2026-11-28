# khipu_strategies.py: hypothesis strategies that build random valid khipu views and mutations
# that each break exactly one contract rule. Used only by tests/fuzz.
import copy

from hypothesis import reject, strategies as st

COLORS = ["W", "AB", "KB", "W:KB", "AB|W", "MB", "B"]
RGB = st.lists(st.integers(0, 255), min_size=3, max_size=3)
RGB_FIELD = st.one_of(st.none(), RGB, st.lists(RGB, min_size=2, max_size=3))
VALUE = st.one_of(st.none(), st.integers(0, 5000))
UNIT = st.floats(0.0, 1.0, allow_nan=False)
UNIT_OR_NULL = st.one_of(st.none(), UNIT)


def group_sum(cords, lo, hi):
    values = [c["value"] for c in cords if lo <= c["order"] <= hi]
    return None if None in values else sum(values)


@st.composite
def cord_lists(draw):
    orders = sorted(draw(st.sets(st.integers(1, 200), min_size=1, max_size=12)))
    return [
        {
            "order": o,
            "color": draw(st.one_of(st.none(), st.sampled_from(COLORS))),
            "rgb": draw(RGB_FIELD),
            "value": draw(VALUE),
            "group_s1": draw(st.one_of(st.none(), st.integers(1, 5))),
            "group_s2": draw(st.one_of(st.none(), st.integers(1, 5))),
        }
        for o in orders
    ]


@st.composite
def group_lists(draw, cords):
    orders = [c["order"] for c in cords]
    out = []
    for seg in ("S1", "S2"):
        for _ in range(draw(st.integers(0, 4))):
            lo = draw(st.sampled_from(orders))
            hi = draw(st.sampled_from([o for o in orders if o >= lo]))
            out.append({"seg": seg, "from": lo, "to": hi, "sum": group_sum(cords, lo, hi)})
    return out


@st.composite
def null_summaries(draw):
    bins = draw(st.lists(st.integers(0, 400), min_size=1, max_size=20))
    if sum(bins) < 1:
        bins[0] = 1
    return {"n": sum(bins), "bins": bins, "observed": draw(st.floats(-5, 5, allow_nan=False)),
            "p": draw(UNIT), "p_bh": draw(UNIT)}


@st.composite
def score_objects(draw):
    return {k: draw(UNIT_OR_NULL) for k in ("sum", "structure", "color", "round")}


@st.composite
def valid_views(draw):
    cords = draw(cord_lists())
    status = draw(st.sampled_from(["compatible", "not_compatible", "not_evaluable"]))
    placeholder = draw(st.booleans())
    if placeholder:
        ident = "PLACEHOLDER-" + draw(st.from_regex(r"[A-Z0-9][A-Z0-9-]{0,8}", fullmatch=True))
    else:
        ident = "QU" + draw(st.from_regex(r"[0-9]{4,5}", fullmatch=True))
    view = {
        "id": ident,
        "kh": draw(st.one_of(st.none(), st.from_regex(r"KH[0-9]{4}", fullmatch=True))),
        "status": status,
        "reason": None,
        "cords": cords,
        "groups": draw(group_lists(cords)),
        "score": None,
        "null": None,
        "rank": None,
        "placeholder": placeholder,
    }
    if draw(st.booleans()):
        view["segmentation"] = draw(st.sampled_from(["S1", "S2"]))
    if status == "not_evaluable":
        view["reason"] = draw(st.sampled_from(["null_value_in_candidate_stretch", "too_short", "x"]))
    else:
        view["score"] = draw(st.one_of(st.none(), score_objects()))
        view["null"] = draw(st.one_of(st.none(), null_summaries()))
        view["rank"] = draw(st.one_of(st.none(), st.integers(1, 500)))
    return view


# Each mutation takes a valid view and returns it broken in exactly one way, or None when the
# view has no spot for that mutation (the example is then discarded).
def _m_value_negative(v):
    v["cords"][0]["value"] = -1
    return v


def _m_value_empty_string(v):
    v["cords"][0]["value"] = ""
    return v


def _m_value_float(v):
    v["cords"][0]["value"] = 1.5
    return v


def _m_rgb_high(v):
    v["cords"][0]["rgb"] = [256, 0, 0]
    return v


def _m_rgb_negative(v):
    v["cords"][0]["rgb"] = [0, -1, 0]
    return v


def _m_rgb_short(v):
    v["cords"][0]["rgb"] = [1, 2]
    return v


def _m_duplicate_order(v):
    v["cords"].append(copy.deepcopy(v["cords"][-1]))
    return v


def _m_unsorted_order(v):
    if len(v["cords"]) < 2:
        return None
    v["cords"][0], v["cords"][1] = v["cords"][1], v["cords"][0]
    return v


def _m_order_zero(v):
    v["cords"][0]["order"] = 0
    return v


def _m_group_sum_off_by_one(v):
    for g in v["groups"]:
        if g["sum"] is not None:
            g["sum"] += 1
            return v
    return None


def _m_group_sum_null_as_zero(v):
    """A range holding a null cord reports a number: the null was imputed."""
    for g in v["groups"]:
        if g["sum"] is None:
            g["sum"] = 0
            return v
    return None


def _m_group_sum_null_when_complete(v):
    for g in v["groups"]:
        if g["sum"] is not None:
            g["sum"] = None
            return v
    return None


def _m_group_from_after_to(v):
    for g in v["groups"]:
        if g["from"] < g["to"]:
            g["from"], g["to"] = g["to"], g["from"]
            return v
    return None


def _m_group_empty_range(v):
    last = v["cords"][-1]["order"]
    v["groups"].append({"seg": "S1", "from": last + 1, "to": last + 2, "sum": 0})
    return v


def _m_p_above_one(v):
    if not v["null"]:
        return None
    v["null"]["p"] = 1.0001
    return v


def _m_p_negative(v):
    if not v["null"]:
        return None
    v["null"]["p"] = -0.0001
    return v


def _m_p_bh_above_one(v):
    if not v["null"]:
        return None
    v["null"]["p_bh"] = 2
    return v


def _m_p_bh_negative(v):
    if not v["null"]:
        return None
    v["null"]["p_bh"] = -1
    return v


def _m_bins_sum(v):
    if not v["null"]:
        return None
    v["null"]["bins"][0] += 1
    return v


def _m_null_n_zero(v):
    if not v["null"]:
        return None
    v["null"]["n"] = 0
    return v


def _m_score_out_of_range(v):
    if not v["score"]:
        return None
    v["score"]["sum"] = 1.5
    return v


def _m_status_unknown(v):
    v["status"] = "maybe"
    return v


def _m_not_evaluable_no_reason(v):
    v["status"] = "not_evaluable"
    v["reason"] = None
    v["score"] = v["null"] = v["rank"] = None
    return v


def _m_not_evaluable_empty_reason(v):
    v["status"] = "not_evaluable"
    v["reason"] = ""
    v["score"] = v["null"] = v["rank"] = None
    return v


def _m_not_evaluable_with_rank(v):
    v["status"] = "not_evaluable"
    v["reason"] = "x"
    v["score"] = v["null"] = None
    v["rank"] = 1
    return v


def _m_not_evaluable_with_score(v):
    v["status"] = "not_evaluable"
    v["reason"] = "x"
    v["null"] = v["rank"] = None
    v["score"] = {"sum": 0.5, "structure": 0.5, "color": 0.5, "round": 0.5}
    return v


def _m_not_evaluable_with_null(v):
    v["status"] = "not_evaluable"
    v["reason"] = "x"
    v["score"] = v["rank"] = None
    v["null"] = {"n": 1, "bins": [1], "observed": 0.0, "p": 0.5, "p_bh": 0.5}
    return v


def _m_evaluable_with_reason(v):
    if v["status"] == "not_evaluable":
        return None
    v["reason"] = "stray"
    return v


def _m_rank_zero(v):
    if v["status"] == "not_evaluable":
        return None
    v["rank"] = 0
    return v


def _m_placeholder_flag_missing(v):
    del v["placeholder"]
    return v


def _m_placeholder_true_real_id(v):
    v["placeholder"] = True
    v["id"] = "QU1001"
    return v


def _m_placeholder_false_placeholder_id(v):
    v["placeholder"] = False
    v["id"] = "PLACEHOLDER-X"
    return v


def _m_extra_field(v):
    v["surprise"] = 1
    return v


def _m_extra_cord_field(v):
    v["cords"][0]["surprise"] = 1
    return v


def _m_missing_required(v):
    del v["cords"]
    return v


def _m_bad_kh(v):
    v["kh"] = "KH12"
    return v


def _m_bad_color(v):
    v["cords"][0]["color"] = "a b"
    return v


def _m_segmentation_unknown(v):
    v["segmentation"] = "S3"
    return v


def _m_group_seg_unknown(v):
    v["groups"].append({"seg": "S9", "from": 1, "to": 1, "sum": 0})
    return v


MUTATIONS = {name[3:]: fn for name, fn in sorted(globals().items()) if name.startswith("_m_")}


@st.composite
def mutated_views(draw):
    """A (mutation_name, broken_view) pair; the view violates exactly the named rule."""
    name = draw(st.sampled_from(sorted(MUTATIONS)))
    view = copy.deepcopy(draw(valid_views()))
    broken = MUTATIONS[name](view)
    if broken is None:
        reject()
    return name, broken
