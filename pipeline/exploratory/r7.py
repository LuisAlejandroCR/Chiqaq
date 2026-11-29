# r7.py: exploratory variant R7 of Amendment 4 (docs/amendment-4/R7_spec.md): cords without knots read
# as 0, and G2 counted over the non-zero values of a stretch with at least 3 of them (else not_evaluable,
# near_empty_stretch). Reuses the primary rule helpers, loader, nulls, score and statistics without editing them;
# G3 and the score run through exact, faster copies (g3_r7, score_record_r7) tested equal to the primary ones.
import hashlib
import json
import multiprocessing
import sqlite3
import sys
from fractions import Fraction
from itertools import combinations
from pathlib import Path

from .. import CONTROL_FIXTURE, PINNED_SHA256, ROOT
from ..analysis import CHUNK, Q, SEGMENTATIONS, is_evaluable, merge_chunks, summarize_null, verdict_of
from ..load import Cord, Record, cords_from_view, load_records
from ..nulls import N0, N2, N_REPLICATES, SEED, permute_cords, permute_values, record_key, stream
from ..rule import (BLOCK_TOL, COMPATIBLE, G2_MIN, MIN_CORDS, NOT_COMPATIBLE, NOT_EVALUABLE, R0, RESIDUAL_CAP, UNIT,
                    Evaluation, Verdict, _closest_split, alternating_windows, color_g1_possible, runs)
from ..score import COLOR_CAP, Score, _count_pairs, alternating_run
from ..stats import clopper_pearson

NEAR_EMPTY = "near_empty_stretch"
MIN_NONZERO = 3            # a stretch needs at least 3 non-zero values (R7_spec.md section 2)
ZERO_STATUS = "no_knots"   # the only value_status that R7 reads as 0
SPEC_PATH = ROOT / "docs" / "amendment-4" / "R7_spec.md"
CONTROL_INDEX = 0          # the record index of QU1001 in its stream key, as in the primary run and Erratum 1


# ---- value reading ----

def value_r7(total_value, value_status):
    """R7 value rule: total_value when available, 0 when no_knots, null otherwise."""
    if value_status == "available":
        return total_value
    if value_status == ZERO_STATUS:
        return 0
    return None


def load_records_r7(db_path):
    """The records of the primary loader with every no_knots cord set to 0; all else is the primary reading."""
    base = load_records(db_path)
    con = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
    try:
        statuses = {}
        query = ("SELECT quipu_id, record_index, recorded_order, value_status FROM cord WHERE okr_level = 1 "
                 "ORDER BY quipu_id, record_index, recorded_order, cord_id")
        for qid, idx, order, vstatus in con.execute(query):
            statuses.setdefault((qid, idx), []).append((order, vstatus))
    finally:
        con.close()
    out = []
    for r in base:
        st = statuses.get((r.quipu_id, r.record_index), [])
        if len(st) != len(r.cords) or any(o != c.order for (o, _), c in zip(st, r.cords)):
            raise ValueError(f"cord order differs from the primary loader in {r.quipu_id}/{r.record_index}")
        cords = []
        for c, (_, vstatus) in zip(r.cords, st):
            if vstatus == ZERO_STATUS:
                if c.value is not None:
                    raise ValueError(f"no_knots cord with a primary value in {r.quipu_id}/{r.record_index}")
                c = Cord(c.order, c.color, 0, c.group_id, c.rgb)
            cords.append(c)
        out.append(Record(r.quipu_id, r.record_index, r.kh, tuple(cords)))
    return out


# ---- the R7 gate ----

def g2_r7(values, minimum=G2_MIN):
    """G2 over the non-zero values: None when fewer than 3 (near-empty), else at least 70 % multiples of 40."""
    nonzero = [v for v in values if v != 0]
    if len(nonzero) < MIN_NONZERO:
        return None
    return Fraction(sum(v % UNIT == 0 for v in nonzero), len(nonzero)) >= minimum


def g3_r7(sums, stretch, tol=BLOCK_TOL):
    """rule.g3 (free split) with zero-sum segments never tried as residual. Same result as rule.g3: a zero
    segment left in the free split adds nothing to either block and only widens the choice of a non-empty
    block A, so removing it as residual can never lower the difference. Needed for speed only: records read
    with no_knots = 0 can hold dozens of zero-sum segments, and rule.g3 tries every pair of them."""
    total = sum(sums)
    fixed = sum(sums[i] for i in stretch)
    others = [i for i in range(len(sums)) if i not in stretch]
    small = [i for i in others if sums[i] != 0 and RESIDUAL_CAP * total >= sums[i]]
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
        larger = Fraction(fixed + sum(free) + diff) / 2
        rel = Fraction(diff) / larger if larger else Fraction(0)
        if best is None or rel < best:
            best = rel
    return (best is not None and best <= tol), best


def _window_score_r7(cords, seg, s1g, s2g, segments, w, structure_ok, color_comp, values_ok):
    """score._window_score (R0 spec) with g3_r7 in place of rule.g3; every component is defined as in section 6."""
    a, b = s2g[w][0], s2g[w + R0.groups - 1][1]
    vals = [cords[i].value for i in range(a, b + 1)]
    rnd = None
    if None not in vals:
        rnd = Fraction(sum(v % UNIT == 0 for v in vals), len(vals))
    sum_comp = None
    if values_ok and segments is not None:
        sums = [sum(cords[i].value for i in range(x, y + 1)) for x, y in segments]
        stretch = {k for k, (x, y) in enumerate(segments) if (x >= a and y <= b if seg == "S2" else x <= b and y >= a)}
        _, best = g3_r7(sums, stretch, R0.block_tol)
        sum_comp = None if best is None else 1 - best
    structure = None
    if structure_ok:
        c1 = {x for x, _ in s1g if a < x <= b}
        c2 = {x for x, _ in s2g if a < x <= b}
        union = c1 | c2
        structure = Fraction(len(c1 & c2), len(union)) if union else None
    return Score(sum_comp, structure, color_comp, rnd, (a, b))


def score_record_r7(cords, seg, verdict=None):
    """score.score_record (R0 spec) with g3_r7; the same result, tested against score.score_record."""
    cords = tuple(cords)
    colors = [c.color for c in cords]
    s2g = runs(colors)
    s1g = runs([c.group_id for c in cords])
    codes = [colors[a] for a, _ in s2g]
    color_comp = Fraction(min(alternating_run(codes), COLOR_CAP), COLOR_CAP) if codes else None
    windows = [] if (None in colors or not codes) else alternating_windows(codes, R0.groups)
    ids_ok = all(c.group_id is not None for c in cords)
    values_ok = all(c.value is not None for c in cords)
    segments = s2g if seg == "S2" else (s1g if ids_ok else None)
    if verdict is not None and verdict.status == COMPATIBLE and verdict.window is not None:
        windows = [verdict.window[0]]
    best = None
    for w in windows:
        sc = _window_score_r7(cords, seg, s1g, s2g, segments, w, ids_ok, color_comp, values_ok)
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


def _passing_windows_r7(cords, s2g, windows, segments, stretch_of):
    """As rule._passing_windows with the R7 G2: ({window: block difference}, some window near-empty)."""
    sums = [sum(cords[i].value for i in range(a, b + 1)) for a, b in segments]
    passing, near = {}, False
    for w in windows:
        a, b = s2g[w][0], s2g[w + R0.groups - 1][1]
        ok = g2_r7([cords[i].value for i in range(a, b + 1)], R0.g2_min)
        if ok is None:
            near = True
            continue
        if not ok:
            continue
        ok3, diff = g3_r7(sums, stretch_of(a, b), R0.block_tol)
        if ok3:
            passing[w] = diff
    return passing, near


def evaluate_r7(cords):
    """rule.evaluate with the R7 G2 and the near_empty_stretch verdict; every other step is the R0 rule."""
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
    if any(c is None for c in colors):
        if color_g1_possible(colors, R0.groups):
            return both(Verdict(NOT_EVALUABLE, "color_missing"))
        return both(Verdict(NOT_COMPATIBLE))
    windows = alternating_windows([colors[a] for a, _ in s2g], R0.groups)
    if not windows:
        return both(Verdict(NOT_COMPATIBLE))
    if any(c.value is None for c in cords):
        a, b = s2g[windows[0]][0], s2g[windows[0] + R0.groups - 1][1]
        inside = any(cords[i].value is None for i in range(a, b + 1))
        return both(Verdict(NOT_EVALUABLE, "null_value_in_candidate_stretch" if inside else "null_value_in_block"))

    def s2_stretch(a, b):
        return {k for k, (x, y) in enumerate(s2g) if x >= a and y <= b}

    def s1_stretch(a, b):
        return {k for k, (x, y) in enumerate(s1g) if x <= b and y >= a}

    pass2, near2 = _passing_windows_r7(cords, s2g, windows, s2g, s2_stretch)
    if any(c.group_id is None for c in cords):
        s1_fixed, pass1, near1 = Verdict(NOT_EVALUABLE, "no_group_ids"), {}, False
    else:
        s1_fixed = None
        pass1, near1 = _passing_windows_r7(cords, s2g, windows, s1g, s1_stretch)
    s2cuts = {a - 1 for a, _ in s2g}
    strong = set()
    for w in pass1.keys() & pass2.keys():
        a, b = s2g[w][0], s2g[w + R0.groups - 1][1]
        if {x - 1 for x, _ in s1g if a < x <= b} <= s2cuts:
            strong.add(w)
    shared = min(strong, key=lambda k: (pass1[k] + pass2[k], k)) if strong else None

    def pick(passing, near):
        if not passing:
            return Verdict(NOT_EVALUABLE, NEAR_EMPTY) if near else Verdict(NOT_COMPATIBLE)
        w = shared if shared is not None else min(passing, key=lambda k: (passing[k], k))
        return Verdict(COMPATIBLE, None, (w, w + R0.groups - 1), passing[w])

    return Evaluation(s1_fixed or pick(pass1, near1), pick(pass2, near2), bool(strong), s1g, s2g)


# ---- the null of section 6, unchanged, around the R7 gate ----

def analyze_record_r7(job):
    """analysis.analyze_record with evaluate_r7: same streams, same score, same harder null."""
    key, cords, n = job[:3]
    lo, hi = (job[3], job[4]) if len(job) > 3 else (0, n)
    obs = evaluate_r7(cords)
    segs = [s for s in SEGMENTATIONS if is_evaluable(obs, s)]
    scores = {s: score_record_r7(cords, s, verdict=verdict_of(obs, s)) for s in segs}
    stats = {s: [] for s in segs}
    compat = {s: bytearray(hi - lo) for s in SEGMENTATIONS}
    for r in range(lo, hi):
        perm = permute_cords(cords, stream(key, N0, r))
        ev = evaluate_r7(perm)
        for s in SEGMENTATIONS:
            compat[s][r - lo] = verdict_of(ev, s).status == COMPATIBLE
        for s in segs:
            stats[s].append(score_record_r7(perm, s, verdict=verdict_of(ev, s)).statistic)
    hard = {s: [] for s in segs}
    if segs:
        for r in range(lo, hi):
            perm = permute_values(cords, stream(key, N2, r))
            ev = evaluate_r7(perm)
            for s in segs:
                hard[s].append(score_record_r7(perm, s, verdict=verdict_of(ev, s)).statistic)
    return {"key": key, "evaluation": obs, "scores": scores, "stats": stats, "hard": hard,
            "compat": {s: bytes(v) for s, v in compat.items()}}


def run_jobs_r7(jobs, workers=None):
    """analyze_record_r7 over all jobs, in order; chunked as analysis.run_jobs (the result does not depend on it)."""
    workers = workers or multiprocessing.cpu_count()
    if workers <= 1:
        return [analyze_record_r7(j) for j in jobs]
    tasks = [(j[0], j[1], j[2], lo, min(lo + CHUNK, j[2])) for j in jobs for lo in range(0, max(j[2], 1), CHUNK)]
    with multiprocessing.Pool(workers) as pool:
        done = list(pool.imap(analyze_record_r7, tasks, chunksize=1))
    out, i = [], 0
    for j in jobs:
        k = len(range(0, max(j[2], 1), CHUNK))
        out.append(merge_chunks(done[i:i + k]))
        i += k
    return out


# ---- run and report ----

def sha256_file(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def spec_sha256():
    """SHA-256 of the frozen specification with LF line endings (as committed)."""
    return hashlib.sha256(SPEC_PATH.read_bytes().replace(b"\r\n", b"\n")).hexdigest()


def baskets(evaluations, seg):
    out = {"compatible": 0, "not_compatible": 0, "not_evaluable": 0, "not_evaluable_reasons": {}}
    for ev in evaluations:
        v = verdict_of(ev, seg)
        out[v.status] += 1
        if v.status == NOT_EVALUABLE:
            out["not_evaluable_reasons"][v.reason] = out["not_evaluable_reasons"].get(v.reason, 0) + 1
    out["not_evaluable_reasons"] = dict(sorted(out["not_evaluable_reasons"].items()))
    return out


def run_r7(records, control_cords, n=N_REPLICATES, workers=None):
    """Everything R7_spec.md section 5 asks for, as one JSON-ready dict (no timings, so it is reproducible)."""
    ctrl_key = record_key("QU1001", CONTROL_INDEX)
    jobs = [(ctrl_key, control_cords, n)] + [(record_key(r.quipu_id, r.record_index), r.cords, n) for r in records]
    results = run_jobs_r7(jobs, workers)
    control, corpus = results[0], results[1:]
    null = summarize_null(corpus, n)
    ctrl_ev = control["evaluation"]
    summary = {"variant": "R7", "exploratory": True, "spec_sha256": spec_sha256(), "records": len(records),
               "replicates": n, "seed": SEED, "q": Q,
               "control": {"id": "QU1001", "S1": ctrl_ev.s1.status, "S2": ctrl_ev.s2.status, "strong": ctrl_ev.strong,
                           "negative_control": {}},
               "segmentations": {}}
    for seg in SEGMENTATIONS:
        k = sum(control["compat"][seg])
        lo, hi = clopper_pearson(k, n)
        summary["control"]["negative_control"][seg] = {"compatible": k, "trials": n, "rate": k / n,
                                                       "ci_low": lo, "ci_high": hi}
        s = null[seg]
        compatibles = []
        for i, (rec, res) in enumerate(zip(records, corpus)):
            if verdict_of(res["evaluation"], seg).status == COMPATIBLE:
                compatibles.append({"id": rec.quipu_id, "kh": rec.kh, "p": s["p"].get(i), "p_bh": s["p_bh"].get(i)})
        block = baskets([res["evaluation"] for res in corpus], seg)
        block.update(evaluable=s["evaluable"], compatibles=compatibles, survivors_bh=len(s["survivors_bh"]),
                     strong_both_nulls=len(s["strong_both_nulls"]), p_global=s["p_global"],
                     chance_baseline={"mean": s["baseline"]["mean"], "max": s["baseline"]["max"]})
        summary["segmentations"][seg] = block
    summary["strong_records"] = sum(res["evaluation"].strong for res in corpus)
    return summary


def pct(x):
    return f"{100 * x:.1f} %"


def render(summary, corpus_sha):
    """The Markdown report copied unchanged to docs/amendment-4/R7_results.md."""
    c = summary["control"]
    lines = [
        "<!-- R7_results.md: conteos de la variante exploratoria R7 (Enmienda 4), generados por",
        "     `python -m pipeline exploratory-r7` y copiados sin editar; sin datos del corpus, solo conteos.",
        "     Se distingue de R7_spec.md (la especificación congelada antes de correr) y de PREREGISTRO.md",
        "     (el resultado preregistrado y la Enmienda 4, que no cambian con este archivo). -->",
        "",
        "# Exploratory variant R7: results",
        "",
        "**Exploratory and post hoc** (PREREGISTRO.md, Amendment 4). Specification `docs/amendment-4/R7_spec.md`, "
        f"sha256 `{summary['spec_sha256']}`. Corpus `medium/quipus.sqlite`, sha256 `{corpus_sha}` (pinned in "
        f"`pipeline/__init__.py`). Null of section 6: {summary['replicates']:,} permutations per record, seed "
        f"{summary['seed']}, Benjamini-Hochberg q = {summary['q']} per segmentation. Generated by "
        "`python -m pipeline exploratory-r7`; the results are not interpreted here.",
        "",
        f"Records: {summary['records']}.",
        "",
        "**Implementation note.** For speed, G3 and the score of R7 run as copies (`g3_r7`, `score_record_r7` in "
        "`pipeline/exploratory/r7.py`) that never try a zero-sum segment as residual. They were tested equal to "
        "`rule.g3` and `score.score_record` on the whole corpus and with fuzzing; `pipeline/rule.py` and "
        "`pipeline/score.py` are not edited. R7_spec.md section 3 says that the rule and the score are reused; "
        "this note records how, and the frozen specification is not edited.",
        "",
        "## Baskets",
        "",
        "| Segmentation | Compatible | Not compatible | Not evaluable | Not evaluable reasons | Evaluable |",
        "|---|---|---|---|---|---|",
    ]
    for seg, b in summary["segmentations"].items():
        reasons = ", ".join(f"`{k}` {v}" for k, v in b["not_evaluable_reasons"].items()) or "none"
        lines.append(f"| {seg} | {b['compatible']} | {b['not_compatible']} | {b['not_evaluable']} | {reasons} | {b['evaluable']} |")
    lines += ["", f"Strong records (S1 and S2 compatible on the same stretch, cuts agreeing): {summary['strong_records']}.",
              "", "## Compatible records and Benjamini-Hochberg", ""]
    for seg, b in summary["segmentations"].items():
        if b["compatibles"]:
            items = "; ".join(f"{x['id']} ({x['kh']}) p = {x['p']:.4f}, p_bh = {x['p_bh']:.4f}" for x in b["compatibles"])
        else:
            items = "none"
        lines.append(f"- {seg}: compatible records: {items}. Records that survive BH at q = {summary['q']}: "
                     f"{b['survivors_bh']} of {b['evaluable']} evaluable; under both nulls: {b['strong_both_nulls']}. "
                     f"Global test p_global = {b['p_global']:.4f}; chance baseline mean = {b['chance_baseline']['mean']:.1f}, "
                     f"max = {b['chance_baseline']['max']}.")
    lines += ["", "## Positive control", "",
              f"`QU1001` under R7: S1 `{c['S1']}`, S2 `{c['S2']}`, strong: {'yes' if c['strong'] else 'no'}. "
              f"Still compatible: {'yes' if c['S1'] == COMPATIBLE and c['S2'] == COMPATIBLE else 'no'}.",
              "", "## Negative control", "",
              f"{summary['replicates']:,} permutations of the cords of `QU1001` under the null of section 6 "
              "(stream key of `QU1001`, record index 0), complete R7 gate, 95 % Clopper-Pearson interval.", "",
              "| Segmentation | Compatible | Rate | 95 % interval |", "|---|---|---|---|"]
    for seg, x in c["negative_control"].items():
        lines.append(f"| {seg} | {x['compatible']} / {x['trials']:,} | {pct(x['rate'])} | {pct(x['ci_low'])} - {pct(x['ci_high'])} |")
    return "\n".join(lines) + "\n"


def main(args):
    """CLI entry of `python -m pipeline exploratory-r7`: checks the corpus hash, runs R7, writes <out>/r7/."""
    db = args.data / "medium" / "quipus.sqlite"
    got = sha256_file(db)
    if got != PINNED_SHA256["medium/quipus.sqlite"]:
        print(f"corpus sha256 mismatch: {got}", file=sys.stderr)
        return 1
    control_cords = cords_from_view(json.loads(CONTROL_FIXTURE.read_text(encoding="utf-8")))
    summary = run_r7(load_records_r7(db), control_cords, args.replicates, args.workers)
    target = args.out / "r7"
    target.mkdir(parents=True, exist_ok=True)
    (target / "summary.json").write_text(json.dumps(summary, indent=1) + "\n", encoding="utf-8")
    (target / "R7_results.md").write_text(render(summary, got), encoding="utf-8", newline="\n")
    for seg, b in summary["segmentations"].items():
        print(f"R7 {seg}: {b['compatible']} / {b['not_compatible']} / {b['not_evaluable']}; survivors BH {b['survivors_bh']}")
    print(f"R7: files in {target}")
    return 0
