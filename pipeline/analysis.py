# analysis.py: the primary analysis of PREREGISTRO.md section 6 (Amendment 1): score, permutation null,
# per-record p, Benjamini-Hochberg per segmentation, global test, harder null, ranking and candidates.
import multiprocessing
import sys

from .export import build_view
from .nulls import N0, N2, N_REPLICATES, SEED, permute_cords, permute_values, record_key, stream
from .rule import COMPATIBLE, NOT_COMPATIBLE, NOT_EVALUABLE, evaluate
from .score import histogram, score_record
from .stats import benjamini_hochberg, empirical_p

SEGMENTATIONS = ("S1", "S2")
Q = 0.05
SORTED_COMPONENTS = ("sum", "structure", "color", "round")


def verdict_of(evaluation, seg):
    return evaluation.s1 if seg == "S1" else evaluation.s2


def is_evaluable(evaluation, seg):
    return verdict_of(evaluation, seg).status != NOT_EVALUABLE


def statistic(cords, seg, evaluation=None):
    """The one statistic of observed and permuted records: mean of the non-null score components."""
    evaluation = evaluation or evaluate(cords)
    return score_record(cords, seg, verdict=verdict_of(evaluation, seg)).statistic


def analyze_record(job):
    """Observed and permuted statistics of one record. The same functions (`evaluate`, `score_record`)
    run on the observed record and on every permutation. `job` is (key, cords, replicates)."""
    key, cords, n = job[:3]
    lo, hi = (job[3], job[4]) if len(job) > 3 else (0, n)  # a chunk of replicates lo..hi-1 (see run_jobs)
    obs = evaluate(cords)
    segs = [s for s in SEGMENTATIONS if is_evaluable(obs, s)]
    scores = {s: score_record(cords, s, verdict=verdict_of(obs, s)) for s in segs}
    stats = {s: [] for s in segs}
    compat = {s: bytearray(hi - lo) for s in SEGMENTATIONS}
    for r in range(lo, hi):
        perm = permute_cords(cords, stream(key, N0, r))
        ev = evaluate(perm)
        for s in SEGMENTATIONS:
            compat[s][r - lo] = verdict_of(ev, s).status == COMPATIBLE
        for s in segs:
            stats[s].append(score_record(perm, s, verdict=verdict_of(ev, s)).statistic)
    hard = {s: [] for s in segs}
    if segs:
        for r in range(lo, hi):
            perm = permute_values(cords, stream(key, N2, r))
            ev = evaluate(perm)
            for s in segs:
                hard[s].append(score_record(perm, s, verdict=verdict_of(ev, s)).statistic)
    return {"key": key, "evaluation": obs, "scores": scores, "stats": stats, "hard": hard,
            "compat": {s: bytes(v) for s, v in compat.items()}}


CHUNK = 125  # replicates per task: spreads a slow record over all workers; the result does not depend on it


def merge_chunks(parts):
    """Join the chunks of one record (in replicate order) into the result of one analyze_record call."""
    first = parts[0]
    return {"key": first["key"], "evaluation": first["evaluation"], "scores": first["scores"],
            "stats": {s: [v for p in parts for v in p["stats"][s]] for s in first["stats"]},
            "hard": {s: [v for p in parts for v in p["hard"][s]] for s in first["hard"]},
            "compat": {s: b"".join(p["compat"][s] for p in parts) for s in first["compat"]}}


def run_jobs(jobs, workers=None, progress=False):
    """analyze_record over all jobs, in order, on `workers` processes (1 = in this process)."""
    workers = workers or multiprocessing.cpu_count()
    if workers <= 1:
        return [analyze_record(j) for j in jobs]
    tasks = [(j[0], j[1], j[2], lo, min(lo + CHUNK, j[2])) for j in jobs for lo in range(0, max(j[2], 1), CHUNK)]
    done = []
    with multiprocessing.Pool(workers) as pool:
        for i, res in enumerate(pool.imap(analyze_record, tasks, chunksize=1), start=1):
            done.append(res)
            if progress and i % 400 == 0:
                print(f"null: {i}/{len(tasks)} tasks", file=sys.stderr, flush=True)
    out, i = [], 0
    for j in jobs:
        k = len(range(0, max(j[2], 1), CHUNK))
        out.append(merge_chunks(done[i:i + k]))
        i += k
    return out


def record_job(record, n=N_REPLICATES):
    return (record_key(record.quipu_id, record.record_index), record.cords, n)


def p_values(results, seg, which="stats"):
    """{index in results: p} for the records evaluable under `seg`."""
    return {i: empirical_p(r["scores"][seg].statistic, r[which][seg]) for i, r in enumerate(results) if seg in r["scores"]}


def bh_family(ps):
    """Benjamini-Hochberg over one family given as {index: p}."""
    idx = list(ps)
    return dict(zip(idx, benjamini_hochberg([ps[i] for i in idx])))


def summarize_null(results, n=N_REPLICATES):
    """Per segmentation: p, p_bh (within-record null), hard-null p and p_bh, the global test and the baseline."""
    out = {}
    for seg in SEGMENTATIONS:
        p = p_values(results, seg)
        p_bh = bh_family(p)
        ph = p_values(results, seg, "hard")
        ph_bh = bh_family(ph)
        observed = sum(r["evaluation"] is not None and verdict_of(r["evaluation"], seg).status == COMPATIBLE for r in results)
        counts = [sum(r["compat"][seg][j] for r in results) for j in range(n)]
        out[seg] = {
            "p": p, "p_bh": p_bh, "p_hard": ph, "p_bh_hard": ph_bh,
            "evaluable": len(p), "observed_compatible": observed,
            "survivors_bh": sorted(i for i, v in p_bh.items() if v <= Q),
            "strong_both_nulls": sorted(i for i, v in p_bh.items() if v <= Q and ph_bh.get(i, 1.0) <= Q),
            "p_global": (1 + sum(c >= observed for c in counts)) / (n + 1),
            "baseline": {"mean": sum(counts) / n, "max": max(counts) if counts else 0, "replicates": n},
        }
    return out


def exact_pairs(evaluation, seg, scores):
    sc = scores.get(seg)
    return (sc.pairs_2_1, sc.pairs_10_1) if sc else (0, 0)


def fill_view(view, result, seg, p, p_bh, n=N_REPLICATES):
    """Write score and null into an evaluable view (not_evaluable views keep them null)."""
    sc = result["scores"].get(seg)
    if sc is None:
        return view
    view["score"] = sc.as_contract()
    view["null"] = {"n": n, "bins": histogram(result["stats"][seg]), "observed": sc.statistic, "p": p, "p_bh": p_bh}
    return view


def rank_key(view, pairs):
    """B2 order: observed desc, p_bh asc, 2:1 pairs desc, 10:1 pairs desc, then (id, kh)."""
    p21, p101 = pairs.get((view["id"], view["kh"]), (0, 0))
    return (-view["null"]["observed"], view["null"]["p_bh"], -p21, -p101, view["id"], view["kh"] or "")


def assign_ranks(views, pairs=None):
    """Rank only the compatible views (1..k, no gaps, no ties); every other view gets rank null.
    One call per segmentation. The result does not depend on the input order."""
    pairs = pairs or {}
    for v in views:
        v["rank"] = None
    ranked = sorted((v for v in views if v["status"] == COMPATIBLE and v["null"] is not None), key=lambda v: rank_key(v, pairs))
    for i, v in enumerate(ranked, start=1):
        v["rank"] = i
    return ranked


def candidate_list(views):
    """Ranks 1-5 and the sixth (flagged) with its per-component difference against rank 5. Fewer than six
    compatible views: only those, with the count; no slot is ever filled with another status."""
    ranked = sorted((v for v in views if v["rank"] is not None), key=lambda v: v["rank"])
    top = ranked[:6]
    out = {"compatible": len(ranked), "candidates": []}
    for v in top:
        entry = {"id": v["id"], "kh": v["kh"], "rank": v["rank"], "score": v["score"],
                 "p": v["null"]["p"], "p_bh": v["null"]["p_bh"], "sixth": v["rank"] == 6}
        out["candidates"].append(entry)
    if len(top) == 6:
        a, b = top[4], top[5]

        def diff(x, y):
            return None if x is None or y is None else y - x

        gap = {k: diff(a["score"][k], b["score"][k]) for k in SORTED_COMPONENTS}
        gap["p_bh"] = diff(a["null"]["p_bh"], b["null"]["p_bh"])
        out["candidates"][5]["difference_vs_rank_5"] = gap
    return out


def primary_summary(results, null_summary, ids, n=N_REPLICATES):
    """The `primary` block of summary.json. `ids` maps a result index to (id, kh)."""
    block = {"n": n, "seed": SEED, "q": Q, "segmentations": {}}
    for seg, s in null_summary.items():
        k = len(s["survivors_bh"])
        block["segmentations"][seg] = {
            "evaluable": s["evaluable"],
            "survivors_bh": k,
            "survivors_message": f"{k} records survive BH",
            "survivors": [list(ids[i]) for i in s["survivors_bh"]],
            "strong_both_nulls": [list(ids[i]) for i in s["strong_both_nulls"]],
            "observed_compatible": s["observed_compatible"],
            "p_global": s["p_global"],
            "chance_baseline": s["baseline"],
        }
    return block


def build_primary_views(records, results, null_summary, catalog, n=N_REPLICATES):
    """Contract views of the corpus with score, null and rank, per segmentation."""
    views = {seg: [] for seg in SEGMENTATIONS}
    pairs = {seg: {} for seg in SEGMENTATIONS}
    for i, (rec, res) in enumerate(zip(records, results)):
        for seg in SEGMENTATIONS:
            view = build_view(rec.quipu_id, rec.kh, rec.cords, res["evaluation"], seg, catalog)
            if i in null_summary[seg]["p"]:
                fill_view(view, res, seg, null_summary[seg]["p"][i], null_summary[seg]["p_bh"][i], n)
                pairs[seg][(rec.quipu_id, rec.kh)] = exact_pairs(res["evaluation"], seg, res["scores"])
            views[seg].append(view)
    for seg in SEGMENTATIONS:
        assign_ranks(views[seg], pairs[seg])
    return views
