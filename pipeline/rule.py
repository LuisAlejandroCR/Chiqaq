# rule.py: the compatibility rule of PREREGISTRO.md (G1-G4 under S1 and S2, residuals, and the
# order of the not_evaluable decision). Pure functions over Cord tuples; thresholds are constants.
from dataclasses import dataclass
from fractions import Fraction
from itertools import combinations, product
from typing import Optional

STRETCH_GROUPS = 6            # G1: six consecutive S2 groups
UNIT = 40                     # G2: multiples of 40
G2_MIN = Fraction(7, 10)      # G2: at least 70 %
BLOCK_TOL = Fraction(1, 10)   # G3: blocks differ by at most 10 % of the larger
RESIDUAL_MAX_SEGMENTS = 2     # section 5
RESIDUAL_CAP = Fraction(1, 10)
MIN_CORDS = 6
COLOR_ENUM_MAX_NULLS = 5      # bound of the exhaustive color-completion check (see color_g1_possible)

COMPATIBLE, NOT_COMPATIBLE, NOT_EVALUABLE = "compatible", "not_compatible", "not_evaluable"


@dataclass(frozen=True)
class Verdict:
    status: str
    reason: Optional[str] = None
    window: Optional[tuple] = None         # (first, last) S2 group index of the chosen stretch
    block_diff: Optional[Fraction] = None  # smallest relative block difference found by G3


@dataclass(frozen=True)
class Evaluation:
    s1: Verdict
    s2: Verdict
    strong: bool
    s1_groups: tuple   # ((first, last) cord indices, ...), runs of okr_group_id; null ids excluded
    s2_groups: tuple   # runs of identical color; null colors excluded


def runs(keys):
    """Maximal runs of equal consecutive keys as (first, last) index pairs; None keys are skipped."""
    out, start = [], None
    for i, k in enumerate(keys):
        if start is not None and (k is None or k != keys[start]):
            out.append((start, i - 1))
            start = None
        if start is None and k is not None:
            start = i
    if start is not None:
        out.append((start, len(keys) - 1))
    return tuple(out)


def recode(codes):
    """Recode per record in order of first appearance: A, B, C..."""
    seen = {}
    return [seen.setdefault(c, len(seen)) for c in codes]


def alternating_windows(codes):
    """Start indexes of six consecutive groups that read A B A B A B (exactly two codes)."""
    r = recode(codes)
    n = STRETCH_GROUPS
    return [i for i in range(len(r) - n + 1)
            if r[i] != r[i + 1] and all(r[i + j] == r[i + j % 2] for j in range(n))]


def color_g1_possible(colors):
    """True when some completion of the null colors could still give a G1 stretch.

    Each null color is tried as the color of its left known neighbour, of its right known
    neighbour, or as one of two fresh colors. Beyond COLOR_ENUM_MAX_NULLS nulls the check is not
    attempted and the answer is True (G1 cannot be refuted, so the record is color_missing and
    never not_compatible)."""
    nulls = [i for i, c in enumerate(colors) if c is None]
    if len(nulls) > COLOR_ENUM_MAX_NULLS:
        return True
    options = []
    for i in nulls:
        left = next((colors[j] for j in range(i - 1, -1, -1) if colors[j] is not None), None)
        right = next((colors[j] for j in range(i + 1, len(colors)) if colors[j] is not None), None)
        options.append(sorted({o for o in (left, right, "\0X", "\0Y") if o is not None}))
    for choice in product(*options):
        trial = list(colors)
        for i, c in zip(nulls, choice):
            trial[i] = c
        groups = runs(trial)
        if alternating_windows([trial[a] for a, _ in groups]):
            return True
    return False


def g2_ok(values):
    """G2: at least 70 % of the stretch values are multiples of 40 (values are non-null here)."""
    if not values:
        return False
    return Fraction(sum(v % UNIT == 0 for v in values), len(values)) >= G2_MIN


def _closest_split(free, fixed):
    """Smallest |B - A| with B = fixed + S and A = free minus S (S a subset of free, A non-empty)."""
    total = sum(free)
    reach = 1
    for s in free:
        reach |= reach << s
    reach ^= 1 << total  # S = all of free would leave block A empty
    lo = max(0, min((total - fixed) // 2, total))
    best = None
    below = (reach & ((1 << (lo + 1)) - 1)).bit_length() - 1
    if below >= 0:
        best = abs(fixed - total + 2 * below)
    upper = reach >> lo
    if upper:
        above = lo + (upper & -upper).bit_length() - 1
        cand = abs(fixed - total + 2 * above)
        best = cand if best is None else min(best, cand)
    return best


def g3(sums, stretch):
    """G3 over segment sums: (passes, smallest relative block difference or None).

    `stretch` is the set of segment indexes that must share one block and cannot be residual.
    Residual: up to 2 other segments whose total is at most 10 % of the record total, chosen to
    minimize the block difference; the remaining segments split freely into two non-empty blocks."""
    total = sum(sums)
    fixed = sum(sums[i] for i in stretch)
    others = [i for i in range(len(sums)) if i not in stretch]
    small = [i for i in others if RESIDUAL_CAP * total >= sums[i]]
    options = [()] + [(i,) for i in small]
    options += [p for p in combinations(small, 2) if RESIDUAL_CAP * total >= sums[p[0]] + sums[p[1]]]
    best = None
    for res in options:
        free = [sums[i] for i in others if i not in res]
        if not free:
            continue
        diff = _closest_split(free, fixed)
        if diff is None:
            continue
        # B + A is fixed, so the larger block is (B + A + diff) / 2
        larger = Fraction(fixed + sum(free) + diff, 2)
        rel = Fraction(diff) / larger if larger else Fraction(0)
        if best is None or rel < best:
            best = rel
    return (best is not None and best <= BLOCK_TOL), best


def _passing_windows(cords, s2g, windows, segments, stretch_of):
    """G2 and G3 for every G1 window under one segmentation: {window: block difference}."""
    sums = [sum(cords[i].value for i in range(a, b + 1)) for a, b in segments]
    passing = {}
    for w in windows:
        a, b = s2g[w][0], s2g[w + STRETCH_GROUPS - 1][1]
        if not g2_ok([cords[i].value for i in range(a, b + 1)]):
            continue
        ok, diff = g3(sums, stretch_of(a, b))
        if ok:
            passing[w] = diff
    return passing


def evaluate(cords):
    """Apply PREREGISTRO.md to one record (cords sorted by recorded order)."""
    cords = tuple(cords)
    n = len(cords)
    colors = [c.color for c in cords]
    s2g = runs(colors)
    s1g = runs([c.group_id for c in cords])

    def both(v):
        return Evaluation(v, v, False, s1g, s2g)

    if n == 0:
        return both(Verdict(NOT_EVALUABLE, "no_level1_cords"))
    if n < MIN_CORDS:
        return both(Verdict(NOT_COMPATIBLE))
    # section 8, steps 1-2: G1 is decided on the colors first
    if any(c is None for c in colors):
        if color_g1_possible(colors):
            return both(Verdict(NOT_EVALUABLE, "color_missing"))
        return both(Verdict(NOT_COMPATIBLE))
    windows = alternating_windows([colors[a] for a, _ in s2g])
    if not windows:
        return both(Verdict(NOT_COMPATIBLE))
    # step 3: G1 passed, so any null value makes the record not evaluable (first window decides)
    if any(c.value is None for c in cords):
        a, b = s2g[windows[0]][0], s2g[windows[0] + STRETCH_GROUPS - 1][1]
        inside = any(cords[i].value is None for i in range(a, b + 1))
        return both(Verdict(NOT_EVALUABLE, "null_value_in_candidate_stretch" if inside else "null_value_in_block"))

    def s2_stretch(a, b):
        return {k for k, (x, y) in enumerate(s2g) if x >= a and y <= b}

    def s1_stretch(a, b):
        return {k for k, (x, y) in enumerate(s1g) if x <= b and y >= a}

    pass2 = _passing_windows(cords, s2g, windows, s2g, s2_stretch)
    # step 4: S1 needs a group id on every cord
    if any(c.group_id is None for c in cords):
        s1_fixed, pass1 = Verdict(NOT_EVALUABLE, "no_group_ids"), {}
    else:
        s1_fixed, pass1 = None, _passing_windows(cords, s2g, windows, s1g, s1_stretch)
    # strong: both segmentations compatible on the same stretch and every spatial cut strictly
    # inside the stretch is also a color cut
    s2cuts = {a - 1 for a, _ in s2g}
    strong = set()
    for w in pass1.keys() & pass2.keys():
        a, b = s2g[w][0], s2g[w + STRETCH_GROUPS - 1][1]
        if {x - 1 for x, _ in s1g if a < x <= b} <= s2cuts:
            strong.add(w)

    shared = min(strong, key=lambda k: (pass1[k] + pass2[k], k)) if strong else None

    def pick(passing):
        if not passing:
            return Verdict(NOT_COMPATIBLE)
        w = shared if shared is not None else min(passing, key=lambda k: (passing[k], k))
        return Verdict(COMPATIBLE, None, (w, w + STRETCH_GROUPS - 1), passing[w])

    return Evaluation(s1_fixed or pick(pass1), pick(pass2), bool(strong), s1g, s2g)
