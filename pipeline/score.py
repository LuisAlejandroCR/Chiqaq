# score.py: the four-component score of PREREGISTRO.md section 6 (sum, structure, color, round),
# the statistic that is mean of the non-null components, and the 2:1 / 10:1 pair counts used only to rank.
from dataclasses import dataclass
from fractions import Fraction
from typing import Optional

from .rule import COMPATIBLE, R0, UNIT, alternating_windows, g3, runs

COLOR_CAP = 6  # section 6: the longest alternating run is capped at 6 and divided by 6
BINS = 20      # histogram of the contract (ranking-and-null.md C6)


@dataclass(frozen=True)
class Score:
    sum: Optional[Fraction]
    structure: Optional[Fraction]
    color: Optional[Fraction]
    round: Optional[Fraction]
    window: Optional[tuple]   # (first cord, last cord) of the stretch the components were read on
    pairs_2_1: int = 0
    pairs_10_1: int = 0

    def components(self):
        return (self.sum, self.structure, self.color, self.round)

    @property
    def statistic(self):
        """Mean of the non-null components, 0.0 when none can be computed (ranking-and-null.md, open point 1)."""
        return statistic_of(self.components())

    def as_contract(self):
        """The contract `score` object: floats in [0,1] or null."""
        return {k: (None if v is None else float(v)) for k, v in
                zip(("sum", "structure", "color", "round"), self.components())}


def statistic_of(components):
    known = [c for c in components if c is not None]
    if not known:
        return 0.0
    return float(sum(known, Fraction(0)) / len(known))


def alternating_run(codes):
    """Longest run of consecutive items that strictly alternate between two codes (a lone item is 1)."""
    best = cur = 0
    for j, c in enumerate(codes):
        if j == 0:
            cur = 1
        elif c == codes[j - 1]:
            cur = 1
        elif cur >= 2 and c == codes[j - 2]:
            cur += 1
        else:
            cur = 2
        best = max(best, cur)
    return best


def _count_pairs(values, ratio):
    """Unordered pairs (i < j) of non-null positive values with one exactly `ratio` times the other."""
    n = 0
    for i in range(len(values)):
        for j in range(i + 1, len(values)):
            a, b = values[i], values[j]
            if a is None or b is None or a <= 0 or b <= 0:
                continue
            if a == ratio * b or b == ratio * a:
                n += 1
    return n


def _window_score(cords, seg, spec, s1g, s2g, segments, w, structure_ok, color_comp, values_ok):
    a, b = s2g[w][0], s2g[w + spec.groups - 1][1]
    vals = [cords[i].value for i in range(a, b + 1)]
    rnd = None
    if None not in vals:
        rnd = Fraction(sum(v % UNIT == 0 for v in vals), len(vals))
    sum_comp = None
    if values_ok and segments is not None:
        sums = [sum(cords[i].value for i in range(x, y + 1)) for x, y in segments]
        stretch = {k for k, (x, y) in enumerate(segments) if (x >= a and y <= b if seg == "S2" else x <= b and y >= a)}
        _, best = g3(sums, stretch, spec.block_tol, spec.contiguous)
        sum_comp = None if best is None else 1 - best
    structure = None
    if structure_ok:
        c1 = {x for x, _ in s1g if a < x <= b}
        c2 = {x for x, _ in s2g if a < x <= b}
        union = c1 | c2
        structure = Fraction(len(c1 & c2), len(union)) if union else None
    return Score(sum_comp, structure, color_comp, rnd, (a, b))


def score_record(cords, seg, spec=R0, verdict=None):
    """Components of one record under one segmentation, read on the best G1 stretch.

    A `compatible` verdict fixes the stretch to the one the gate chose (PREREGISTRO.md section 6 reads the
    score on the stretch). Otherwise, with several G1 stretches, the one with the highest statistic is
    read (earliest on ties); the same code scores the observed and every permuted record. Without a G1 stretch only `color` can be
    computed. `sum` needs every value, `round` every value of the stretch, `structure` every group id."""
    cords = tuple(cords)
    colors = [c.color for c in cords]
    s2g = runs(colors)
    s1g = runs([c.group_id for c in cords])
    codes = [colors[a] for a, _ in s2g]
    color_comp = Fraction(min(alternating_run(codes), COLOR_CAP), COLOR_CAP) if codes else None
    windows = [] if (None in colors or not codes) else alternating_windows(codes, spec.groups)
    ids_ok = all(c.group_id is not None for c in cords)
    values_ok = all(c.value is not None for c in cords)
    segments = s2g if seg == "S2" else (s1g if ids_ok else None)
    if verdict is not None and verdict.status == COMPATIBLE and verdict.window is not None:
        windows = [verdict.window[0]]
    best = None
    for w in windows:
        sc = _window_score(cords, seg, spec, s1g, s2g, segments, w, ids_ok, color_comp, values_ok)
        if best is None or sc.statistic > best[0].statistic:
            best = (sc, w)
    if best is None:
        return Score(None, None, color_comp, None, None)
    sc, w = best
    a, b = sc.window
    in_group = 0
    for x, y in s2g:
        in_group += _count_pairs([cords[i].value for i in range(x, y + 1)], 2)
    stretch_vals = [cords[i].value for i in range(a, b + 1)]
    return Score(sc.sum, sc.structure, sc.color, sc.round, sc.window, in_group, _count_pairs(stretch_vals, 10))


def histogram(values, bins=BINS):
    """Counts of values in [0,1] over `bins` equal-width bins; the last bin is closed."""
    counts = [0] * bins
    for v in values:
        counts[min(int(v * bins + 1e-9), bins - 1)] += 1
    return counts
