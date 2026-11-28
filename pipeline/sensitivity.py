# sensitivity.py: the post hoc sensitivity analysis frozen in Amendment 2 of PREREGISTRO.md: the family of
# nulls N0-N3, false positive rates per gate, the calibrated p99 threshold, the table of specifications
# R0-R6 and the degradation curves. It never changes a primary view; it writes <out>/sensitivity/*.json.
import json
import multiprocessing
import random
import sys
import time
from collections import Counter
from fractions import Fraction

from .analysis import statistic, verdict_of
from .nulls import (N0, N1, N2, N3, NOISE, SWAPS, N_REPLICATES, SEED, donor_pool, noisy_values, permute_cords,
                    permute_values, record_key, stream, substitute_values, swap_cords)
from .rule import (COMPATIBLE, MIN_CORDS, NOT_EVALUABLE, R0, Spec, _passing_windows, alternating_windows, evaluate,
                   g2_ok, runs)
from .stats import mean_ci, percentile, rate

SEGMENTATIONS = ("S1", "S2")
GATES = ("G1", "G2|G1", "G3|G1,G2", "gate")
NCOUNTS = 7  # per null, spec and segmentation: g1, g2, g3, gate, trials, not evaluable before G1, after G1

# Amendment 2 A: what each null keeps and breaks (verbatim from the table)
NULLS = {
    "N0": {"operation": "Shuffle of whole cords within the record (the null of section 6)",
           "keeps": "Multiset of colors and of values; group boundaries and spacings",
           "breaks": "Order of colors and values along the record"},
    "N1": {"operation": "N0 stratified by color composition: records are grouped by number of distinct colors and by "
                        "color balance (share of the most frequent color); N0 within each stratum, rate reported per stratum",
           "keeps": "As N0, plus the color composition class",
           "breaks": "Order, within a class"},
    "N2": {"operation": "The harder null of section 6: values shuffled among cords; colors and group boundaries fixed",
           "keeps": "Color sequence, so G1 passes as often as in the original; boundaries",
           "breaks": "Which value sits in which cord and group"},
    "N3": {"operation": "Between records: the values of the record are replaced by those of another evaluable record of "
                        "the corpus with the same number of level-1 cords (the nearest number if none), colors and "
                        "boundaries fixed",
           "keeps": "Colors; boundaries; a real value distribution of the corpus",
           "breaks": "The link between the record's colors and its values"},
}

# Amendment 2 C: one change per row relative to R0
SPECS = {
    "R0": {"spec": R0, "change": "Preregistered rule", "direction": "Reference"},
    "R1": {"spec": Spec(contiguous=True), "change": "G3 with contiguous blocks", "direction": "Stricter"},
    "R2": {"spec": Spec(g2_min=Fraction(4, 5)), "change": "G2 at least 80 % multiples of 40", "direction": "Stricter"},
    "R3": {"spec": Spec(block_tol=Fraction(1, 20)), "change": "G3 difference at most 5 %", "direction": "Stricter"},
    "R4": {"spec": Spec(groups=5), "change": "G1 with 5 alternating groups instead of 6", "direction": "Relaxed"},
    "R5": {"spec": Spec(g2_min=Fraction(3, 5)), "change": "G2 at least 60 % multiples of 40", "direction": "Relaxed"},
    "R6": {"spec": Spec(block_tol=Fraction(3, 20)), "change": "G3 difference at most 15 %", "direction": "Relaxed"},
}
SPEC_PARAMS = {  # the parameters each row sets, for the output and the single-change test
    k: {"groups": v["spec"].groups, "g2_min": float(v["spec"].g2_min), "block_tol": float(v["spec"].block_tol),
        "contiguous": v["spec"].contiguous} for k, v in SPECS.items()}

# Amendment 2 D
CURVE_SWAPS = tuple(range(14))
CURVE_NOISE = (0, 0.025, 0.05, 0.10, 0.20, 0.40)
CURVE_REPLICATES = 200

# which specs each null evaluates (D3 asks for the rate under N0 and N2 for every row)
NULL_SPECS = {"N0": tuple(SPECS), "N1": ("R0",), "N2": tuple(SPECS), "N3": ("R0",)}
NULL_CODE = {"N0": N0, "N1": N1, "N2": N2, "N3": N3}


def gate_stages(cords, spec=R0):
    """Which gates pass, for one record and one spec:
    {seg: (G1, G2|G1, G3|G1,G2, complete gate, not evaluable before G1, not evaluable after G1)}.

    G1 and G2 are read on the S2 stretches (they do not depend on the segmentation). Each replicate is
    classified per segmentation with the reasons of evaluate() (PREREGISTRO.md section 8): no level-1 cords or
    a null color that could change the S2 groups make it not evaluable before G1; once G1 passes, a null value
    (or, for S1, a null group id) makes it not evaluable after G1. A not evaluable replicate counts as passing
    or failing no gate it did not reach; it is never a G2 or G3 failure."""
    cords = tuple(cords)
    colors = [c.color for c in cords]
    s2g = runs(colors)
    windows = []
    if len(cords) >= MIN_CORDS and None not in colors:
        windows = alternating_windows([colors[a] for a, _ in s2g], spec.groups)
    g1 = bool(windows)
    g2 = False
    for w in windows:
        a, b = s2g[w][0], s2g[w + spec.groups - 1][1]
        vals = [cords[i].value for i in range(a, b + 1)]
        if None not in vals and g2_ok(vals, spec.g2_min):
            g2 = True
            break
    ev = evaluate(cords, spec)
    out = {}
    for seg in SEGMENTATIONS:
        gate = verdict_of(ev, seg).status == COMPATIBLE
        ne = verdict_of(ev, seg).status == NOT_EVALUABLE
        ne_pre, ne_post = ne and not g1, ne and g1
        ok = g1 and not ne
        out[seg] = (g1, ok and g2, ok and g2 and gate, gate, ne_pre, ne_post)
    return out


def stratum(cords):
    """The N1 stratum: number of distinct colors (4 means 4 or more) and the share of the most frequent."""
    colors = [c.color for c in cords if c.color is not None]
    if not colors:
        return "no_colors"
    share = max(Counter(colors).values()) / len(colors)
    band = "100" if share == 1 else ("75-100" if share >= 0.75 else ("50-75" if share >= 0.5 else "lt50"))
    return f"d{min(len(set(colors)), 4)}_b{band}"


def _perm_for(null, cords, key, rep, pool):
    rng = stream(key, NULL_CODE[null], rep)
    if null in ("N0", "N1"):
        return permute_cords(cords, rng), None
    if null == "N2":
        return permute_values(cords, rng), None
    return substitute_values(cords, key, pool, rng)


def null_counts(job):
    """For one record: counts of passed gates per null, spec and segmentation, over `n` replicates, plus the
    R0 statistics under N0 and N2 when `want_stats`. job = (key, cords, n, pool, want_stats)."""
    key, cords, n, pool, want_stats = job[:5]
    lo, hi = (job[5], job[6]) if len(job) > 5 else (0, n)
    counts, stats, subst = {}, {}, Counter()
    for null, specs in NULL_SPECS.items():
        for name in specs:
            for seg in SEGMENTATIONS:
                counts[(null, name, seg)] = [0] * NCOUNTS  # g1, g2, g3, gate, trials, ne before G1, ne after G1
    for null, specs in NULL_SPECS.items():
        if null == "N3" and not pool:
            continue
        for r in range(lo, hi):
            perm, donor_n = _perm_for(null, cords, key, r, pool)
            if null == "N3":
                subst["same" if donor_n == len(cords) else "nearest"] += 1
            for name in specs:
                st = gate_stages(perm, SPECS[name]["spec"])
                for seg in SEGMENTATIONS:
                    c = counts[(null, name, seg)]
                    for i in range(4):
                        c[i] += st[seg][i]
                    c[4] += 1
                    c[5] += st[seg][4]
                    c[6] += st[seg][5]
            if want_stats and null in ("N0", "N2"):
                ev0 = evaluate(perm)
                for seg in SEGMENTATIONS:
                    stats.setdefault((null, seg), []).append(statistic(perm, seg, ev0))
    return {"key": key, "counts": counts, "stats": stats, "stratum": stratum(cords), "substitution": dict(subst)}


def legacy_control_rate(cords, n=N_REPLICATES):
    """The negative control as computed for Amendment 1, verbatim: random.Random(1549), n shuffles of the cord
    list, so the S1 group id travels with its cord. Reproduces the 10.7 % and 10.8 % of Amendment 1. It is not
    the section 6 null (that is N0, permute_cords); see PREREGISTRO.md, Erratum 1."""
    rng = random.Random(SEED)
    hits = {"S1": 0, "S2": 0}
    for _ in range(n):
        shuffled = list(cords)
        rng.shuffle(shuffled)
        ev = evaluate(shuffled)
        for seg in SEGMENTATIONS:
            hits[seg] += verdict_of(ev, seg).status == COMPATIBLE
    return {seg: rate(hits[seg], n) for seg in SEGMENTATIONS}


def _gate_rates(totals, n):
    """{gate: rate dict} from summed [g1, g2, g3, gate, trials, ne_pre, ne_post] where trials counts replicates.

    Conditional rates are over evaluable replicates (PREREGISTRO.md section 8, Amendment 2 A): G1 excludes the
    replicates not evaluable before G1, G2|G1 excludes those that pass G1 and are then not evaluable. The
    complete gate stays over all replicates (a not evaluable replicate is not compatible). Each rate carries the
    count of not evaluable replicates excluded from it (for the complete gate, all of them)."""
    g1, g2, g3, gate, trials, ne_pre, ne_post = totals
    out = {"G1": rate(g1, trials - ne_pre), "G2|G1": rate(g2, g1 - ne_post), "G3|G1,G2": rate(g3, g2),
           "gate": rate(gate, trials)}
    for g, ne in zip(GATES, (ne_pre, ne_post, 0, ne_pre + ne_post)):
        out[g]["not_evaluable"] = ne
        out[g]["n_replicates"] = n
    return out


def _distribution(values):
    if not values:
        return {"records": 0, "mean": None, "p05": None, "p50": None, "p95": None, "max": None}
    return {"records": len(values), "mean": sum(values) / len(values), "p05": percentile(values, 5),
            "p50": percentile(values, 50), "p95": percentile(values, 95), "max": max(values)}


def corpus_entry(per_record, n):
    """Pooled rates plus the mean and distribution of the per-record rates, over evaluable records."""
    pooled = [0] * NCOUNTS
    per = {g: [] for g in GATES}
    for c in per_record:
        for i in range(NCOUNTS):
            pooled[i] += c[i]
        g1, g2, g3, gate, trials, ne_pre, ne_post = c
        if trials - ne_pre:
            per["G1"].append(g1 / (trials - ne_pre))
        if g1 - ne_post:
            per["G2|G1"].append(g2 / (g1 - ne_post))
        if g2:
            per["G3|G1,G2"].append(g3 / g2)
        per["gate"].append(gate / trials)
    return {"evaluable_records": len(per_record), "rates": _gate_rates(pooled, n),
            "mean_over_evaluable_records": {g: (sum(v) / len(v) if v else None) for g, v in per.items()},
            "per_record_distribution": {g: _distribution(v) for g, v in per.items()}}


def evaluable_segs(ev):
    return {seg for seg in SEGMENTATIONS if verdict_of(ev, seg).status != NOT_EVALUABLE}


CHUNK = 125  # replicates per task, so that one slow record is spread over all workers; results do not depend on it


def merge_counts(parts):
    """Sum the chunks of one record; the R0 statistics are concatenated in replicate order."""
    first = parts[0]
    counts = {k: [sum(p["counts"][k][i] for p in parts) for i in range(NCOUNTS)] for k in first["counts"]}
    stats = {k: [v for p in parts for v in p["stats"][k]] for k in first["stats"]}
    subst = Counter()
    for p in parts:
        subst.update(p["substitution"])
    return {"key": first["key"], "counts": counts, "stats": stats, "stratum": first["stratum"], "substitution": dict(subst)}


def run_counts(jobs, workers):
    workers = workers or multiprocessing.cpu_count()
    if workers <= 1:
        return [null_counts(j) for j in jobs]
    tasks = [(*j[:5], lo, min(lo + CHUNK, j[2])) for j in jobs for lo in range(0, max(j[2], 1), CHUNK)]
    done = []
    with multiprocessing.Pool(workers) as pool:
        for i, res in enumerate(pool.imap(null_counts, tasks, chunksize=1), start=1):
            done.append(res)
            if i % 400 == 0:
                print(f"sensitivity: {i}/{len(tasks)} tasks", file=sys.stderr, flush=True)
    out, i = [], 0
    for j in jobs:
        k = len(range(0, max(j[2], 1), CHUNK))
        out.append(merge_counts(done[i:i + k]))
        i += k
    return out


def curve_replicate(cords, level_kind, level, rep, key):
    """One degraded copy of the control: k disjoint swaps, or noise e on every value."""
    if level_kind == "swaps":
        return swap_cords(cords, level, stream(key, SWAPS, rep, salt=level))
    return noisy_values(cords, level, stream(key, NOISE, rep, salt=int(level * 1000)))


def curve(cords, kind, levels, n=CURVE_REPLICATES):
    key = record_key("QU1001", 0)
    out = []
    for level in levels:
        flags = {s: 0 for s in SEGMENTATIONS}
        scores = {s: [] for s in SEGMENTATIONS}
        for r in range(n):
            deg = curve_replicate(cords, kind, level, r, key)
            ev = evaluate(deg)
            for s in SEGMENTATIONS:
                flags[s] += verdict_of(ev, s).status == COMPATIBLE
                scores[s].append(statistic(deg, s, ev))
        entry = {"k" if kind == "swaps" else "e_percent": level if kind == "swaps" else level * 100, "replicates": n,
                 "segmentations": {}}
        for s in SEGMENTATIONS:
            m, lo, hi = mean_ci(scores[s])
            f = rate(flags[s], n)
            entry["segmentations"][s] = {"fraction_compatible": f["value"], "ci_low": f["ci_low"], "ci_high": f["ci_high"],
                                         "compatible": flags[s], "mean_score": m,
                                         "mean_score_ci_low": max(0.0, lo), "mean_score_ci_high": min(1.0, hi)}
        out.append(entry)
    return out


def observed_counts(records, spec):
    """Corpus statuses per segmentation under one spec."""
    out = {s: Counter() for s in SEGMENTATIONS}
    for r in records:
        ev = evaluate(r.cords, spec)
        for s in SEGMENTATIONS:
            out[s][verdict_of(ev, s).status] += 1
    return {s: {k: out[s].get(k, 0) for k in ("compatible", "not_compatible", "not_evaluable")} for s in SEGMENTATIONS}


def assemble(records, control_cords, results, n, curves=None, primary_summary=None, compute_seconds=None):
    """Build every file of <out>/sensitivity/ from the per-record counts. `results[0]` is the control, the
    others follow `records`."""
    ctrl, rest = results[0], results[1:]
    ev_by_rec = [evaluate(r.cords) for r in records]
    files = {}
    files["nulls.json"] = {"seed": SEED, "replicates": n, "nulls": NULLS}

    def counts_of(res, null, spec, seg):
        return res["counts"][(null, spec, seg)]

    fpr = {"seed": SEED, "replicates": n, "gates": list(GATES), "nulls": {}}
    for null in NULLS:
        subjects = {}
        qu = {}
        for seg in SEGMENTATIONS:
            qu[seg] = {"rates": _gate_rates(counts_of(ctrl, null, "R0", seg), n)}
        subjects["QU1001"] = qu
        corpus = {}
        for seg in SEGMENTATIONS:
            sel = [counts_of(res, null, "R0", seg) for res, ev in zip(rest, ev_by_rec) if seg in evaluable_segs(ev)]
            if null == "N3":
                sel = [c for c in sel if c[4] > 0]
            corpus[seg] = corpus_entry(sel, n)
            corpus[seg]["not_evaluable_records"] = sum(seg not in evaluable_segs(ev) for ev in ev_by_rec)
        subjects["corpus"] = corpus
        entry = {"subjects": subjects}
        if null == "N1":
            strata = {}
            for seg in SEGMENTATIONS:
                by = {}
                for res, ev in zip(rest, ev_by_rec):
                    if seg in evaluable_segs(ev):
                        by.setdefault(res["stratum"], []).append(counts_of(res, "N1", "R0", seg))
                strata[seg] = {k: {"records": len(v), **corpus_entry(v, n)} for k, v in sorted(by.items())}
            entry["strata"] = strata
            entry["qu1001_stratum"] = ctrl["stratum"]
        if null == "N3":
            sub = Counter()
            for res in [ctrl] + rest:
                sub.update(res["substitution"])
            entry["donor_substitutions"] = {"same_cord_count": sub.get("same", 0), "nearest_cord_count": sub.get("nearest", 0)}
        fpr["nulls"][null] = entry
    fpr["legacy_negative_control"] = legacy_control_rate(control_cords, n)
    files["fpr.json"] = fpr

    thr = {"seed": SEED, "replicates": n, "target_false_positive_rate": 0.01, "nulls": {}}
    for null in ("N0", "N2"):
        thr["nulls"][null] = {}
        for seg in SEGMENTATIONS:
            vals = ctrl["stats"][(null, seg)]
            thr["nulls"][null][seg] = {"p99": percentile(vals, 99), "observed": statistic(control_cords, seg),
                                       "n_replicates": len(vals)}
    files["threshold.json"] = thr

    rows = {}
    for name, meta in SPECS.items():
        spec = meta["spec"]
        obs = observed_counts(records, spec)
        qe = evaluate(control_cords, spec)
        row = {"change": meta["change"], "direction": meta["direction"], "parameters": SPEC_PARAMS[name], "segmentations": {}}
        for seg in SEGMENTATIONS:
            seg_entry = {"corpus": obs[seg], "qu1001_compatible": verdict_of(qe, seg).status == COMPATIBLE}
            for null in ("N0", "N2"):
                qc = counts_of(ctrl, null, name, seg)
                q = rate(qc[3], qc[4])
                sel = [counts_of(res, null, name, seg) for res, ev in zip(rest, ev_by_rec) if seg in evaluable_segs(ev)]
                pooled = [sum(c[i] for c in sel) for i in range(NCOUNTS)]
                c = rate(pooled[3], pooled[4])
                seg_entry[f"fpr_{null}"] = {"qu1001": q, "corpus": c}
            row["segmentations"][seg] = seg_entry
        rows[name] = row
    files["specs.json"] = {"seed": SEED, "replicates": n, "rows": rows}

    if curves is not None:
        files["curve_swaps.json"] = {"seed": SEED, "replicates_per_level": CURVE_REPLICATES, "levels": curves["swaps"]}
        files["curve_noise.json"] = {"seed": SEED, "replicates_per_level": CURVE_REPLICATES, "levels": curves["noise"]}
    files["_meta"] = {"compute_seconds": compute_seconds, "primary_summary": primary_summary}
    return files


def fmt(x, digits=4):
    """Four significant digits, so that a rate such as 1.8e-05 is not shown as 0.0000."""
    return "n/a" if x is None else f"{x:.{digits}g}"


def report(files):
    """Markdown report: the primary analysis first (as obtained), then every row of every table of Amendment 2,
    each labeled as a sensitivity analysis."""
    label = "sensitivity analysis (Amendment 2)"
    out = ["# Primary analysis (Amendment 1)", ""]
    prim = files["_meta"].get("primary_summary")
    if prim:
        for seg, b in prim["segmentations"].items():
            out.append(f"- {seg}: {b['survivors_message']} (of {b['evaluable']} evaluable); p_global = {b['p_global']:.4f}; "
                       f"observed compatible = {b['observed_compatible']}; chance baseline mean = "
                       f"{b['chance_baseline']['mean']:.2f}, max = {b['chance_baseline']['max']}")
    else:
        out.append("- The primary summary was not found next to this output.")
    out += ["", f"# {label}: nulls", ""]
    for k, v in files["nulls.json"]["nulls"].items():
        out.append(f"- {k}: keeps: {v['keeps']}. Breaks: {v['breaks']}.")
    out += ["", f"# {label}: false positive rates", "",
            "Conditional rates are over evaluable replicates; the replicates that were not evaluable (section 8) are "
            "excluded from the rate and counted next to it. The complete gate is over all replicates.",
            "N3 donors are evaluable records, which may hold null values (a record whose G1 fails is evaluable "
            "whatever its values); a donor with more cords than the record gives its first values, one with fewer "
            "leaves the last cords null, so such a replicate can be not evaluable.", ""]
    for null, entry in files["fpr.json"]["nulls"].items():
        for subj, segs in entry["subjects"].items():
            for seg, data in segs.items():
                rates = data["rates"]
                cells = "; ".join(f"{g} {fmt(rates[g]['value'])} [{fmt(rates[g]['ci_low'])}, {fmt(rates[g]['ci_high'])}] "
                                  f"({rates[g]['successes']}/{rates[g]['trials']}, not evaluable {rates[g]['not_evaluable']})"
                                  for g in GATES)
                out.append(f"- {null} {subj} {seg}: {cells}")
    out += ["", f"# {label}: calibrated threshold (p99 of the score under the null)", ""]
    for null, segs in files["threshold.json"]["nulls"].items():
        for seg, d in segs.items():
            out.append(f"- {null} {seg}: p99 = {fmt(d['p99'])}; observed QU1001 = {fmt(d['observed'])}")
    out += ["", f"# {label}: table of specifications", "",
            "| Row | Change | Direction | Seg | compatible / not_compatible / not_evaluable | QU1001 | FPR N0 (QU1001) | FPR N2 (QU1001) | FPR N0 (corpus) | FPR N2 (corpus) |",
            "|---|---|---|---|---|---|---|---|---|---|"]

    def cell(r):
        return f"{fmt(r['value'])} [{fmt(r['ci_low'])}, {fmt(r['ci_high'])}]"

    for name, row in files["specs.json"]["rows"].items():
        for seg, d in row["segmentations"].items():
            c = d["corpus"]
            out.append(f"| {name} | {row['change']} | {row['direction']} | {seg} | {c['compatible']} / {c['not_compatible']} / "
                       f"{c['not_evaluable']} | {'compatible' if d['qu1001_compatible'] else 'not compatible'} | "
                       f"{cell(d['fpr_N0']['qu1001'])} | {cell(d['fpr_N2']['qu1001'])} | {cell(d['fpr_N0']['corpus'])} | {cell(d['fpr_N2']['corpus'])} |")
    for fname, title, key in (("curve_swaps.json", "swaps", "k"), ("curve_noise.json", "noise on values", "e_percent")):
        if fname in files:
            out += ["", f"# {label}: sensitivity curve, {title}", "", f"| {key} | Seg | fraction compatible [95 % CI] | mean score [95 % CI] |", "|---|---|---|---|"]
            for lv in files[fname]["levels"]:
                for seg, d in lv["segmentations"].items():
                    out.append(f"| {lv[key]} | {seg} | {fmt(d['fraction_compatible'])} [{fmt(d['ci_low'])}, {fmt(d['ci_high'])}] | "
                               f"{fmt(d['mean_score'])} [{fmt(d['mean_score_ci_low'])}, {fmt(d['mean_score_ci_high'])}] |")
    return "\n".join(out) + "\n"


def run_sensitivity(records, control_cords, out_dir, n=N_REPLICATES, workers=None, primary_summary=None, with_curves=True):
    """Run everything and write <out_dir>/sensitivity/. Returns the dict of files."""
    started = time.time()
    keys = [record_key(r.quipu_id, r.record_index) for r in records]
    evs = [evaluate(r.cords) for r in records]
    pool = donor_pool([(k, r.cords) for k, r, ev in zip(keys, records, evs) if evaluable_segs(ev) and r.cords])
    ctrl_key = record_key("QU1001", 0)
    jobs = [(ctrl_key, control_cords, n, pool, True)] + [(k, r.cords, n, pool, False) for k, r in zip(keys, records)]
    results = run_counts(jobs, workers)
    curves = None
    if with_curves:
        curves = {"swaps": curve(control_cords, "swaps", CURVE_SWAPS), "noise": curve(control_cords, "noise", CURVE_NOISE)}
    files = assemble(records, control_cords, results, n, curves, primary_summary, round(time.time() - started, 1))
    target = out_dir / "sensitivity"
    target.mkdir(parents=True, exist_ok=True)
    for name, data in files.items():
        if name.startswith("_"):
            continue
        (target / name).write_text(json.dumps(data, indent=1) + "\n", encoding="utf-8")
    (target / "report.md").write_text(report(files), encoding="utf-8")
    return files
