# __main__.py: command line of the pipeline. `python -m pipeline run` downloads, loads, applies the
# rule, exports one view per khipu and segmentation, and prints the three baskets.
import argparse
import json
import sys
import time

from . import CONTROL_FIXTURE, DATA_DIR, OUT_DIR, SOURCE_COMMIT, SOURCE_REPO
from .download import download
from .analysis import (build_primary_views, candidate_list, fill_view, primary_summary, record_job, run_jobs,
                       summarize_null, analyze_record)
from .export import basket_lines, build_view, summarize, write_view
from .load import cords_from_view, load_catalog, load_records
from .nulls import N_REPLICATES, record_key
from .rule import COMPATIBLE, evaluate
from .stats import empirical_p


CONTROL_INDEX = 0  # the control has no KH record; its record index in the stream key


def control_inputs(fixture):
    view = json.loads(fixture.read_text(encoding="utf-8"))
    return view, cords_from_view(view)


def run_control(fixture, out_dir, replicates=N_REPLICATES, workers=1):
    """Apply the rule to the public QU1001 model, with its null, and export its two views.
    The control is a reference, not a candidate: it is never ranked and not part of any BH family."""
    view, cords = control_inputs(fixture)
    evaluation = evaluate(cords)
    result = analyze_record((record_key(view["id"], CONTROL_INDEX), cords, replicates))
    for seg in ("S1", "S2"):
        v = build_view(view["id"], view["kh"], cords, evaluation, seg, {})
        if seg in result["scores"]:
            p = empirical_p(result["scores"][seg].statistic, result["stats"][seg])
            fill_view(v, result, seg, p, p, replicates)
        write_view(out_dir, v)
    return {"id": view["id"], "S1": evaluation.s1.status, "S2": evaluation.s2.status, "strong": evaluation.strong}


def run(args):
    out_dir = args.out
    out_dir.mkdir(parents=True, exist_ok=True)
    verified = {} if args.skip_download else download(args.data)
    if args.skip_download:
        print("download: skipped")
    else:
        print("download: ok " + ", ".join(f"{k} sha256={v[:12]}" for k, v in verified.items()))
    control = run_control(CONTROL_FIXTURE, out_dir, args.replicates, args.workers)
    print(f"control {control['id']}: S1={control['S1']} S2={control['S2']} strong={control['strong']}")
    if not (control["S1"] == COMPATIBLE and control["S2"] == COMPATIBLE and control["strong"]):
        print("positive control failed")
        return 1
    catalog = load_catalog(args.data / "large" / "csv" / "okr_ascher_color_dc.csv")
    records = load_records(args.data / "medium" / "quipus.sqlite")
    started = time.time()
    results = run_jobs([record_job(r, args.replicates) for r in records], args.workers, progress=True)
    print(f"null: {len(records)} records x {args.replicates} replicates in {time.time() - started:.0f} s")
    null_summary = summarize_null(results, args.replicates)
    views = build_primary_views(records, results, null_summary, catalog, args.replicates)
    for seg in views:
        for view in views[seg]:
            write_view(out_dir, view)
    source = {"repo": SOURCE_REPO, "commit": SOURCE_COMMIT, "files": verified}
    summary = summarize([(r, res["evaluation"]) for r, res in zip(records, results)], control, source)
    ids = {i: (r.quipu_id, r.kh) for i, r in enumerate(records)}
    summary["primary"] = primary_summary(results, null_summary, ids, args.replicates)
    summary["primary"]["compute_seconds"] = round(time.time() - started, 1)
    candidates = {seg: candidate_list(views[seg]) for seg in views}
    (out_dir / "candidates.json").write_text(json.dumps(candidates, indent=1) + "\n", encoding="utf-8")
    (out_dir / "summary.json").write_text(json.dumps(summary, indent=1) + "\n", encoding="utf-8")
    print("\n".join(basket_lines(summary)))
    for seg, block in summary["primary"]["segmentations"].items():
        print(f"{seg}: {block['survivors_message']} (of {block['evaluable']} evaluable); p_global={block['p_global']:.4f}; "
              f"chance baseline mean={block['chance_baseline']['mean']:.1f} max={block['chance_baseline']['max']}; "
              f"observed compatible={block['observed_compatible']}")
    return 0


def sensitivity(args):
    """Amendment 2: nulls N0-N3, specifications R0-R6, calibrated threshold and curves, into <out>/sensitivity/."""
    from .sensitivity import run_sensitivity

    out_dir = args.out
    out_dir.mkdir(parents=True, exist_ok=True)
    _, control_cords = control_inputs(CONTROL_FIXTURE)
    records = load_records(args.data / "medium" / "quipus.sqlite")
    summary_path = out_dir / "summary.json"
    primary = None
    if summary_path.exists():
        primary = json.loads(summary_path.read_text(encoding="utf-8")).get("primary")
    started = time.time()
    run_sensitivity(records, control_cords, out_dir, args.replicates, args.workers, primary)
    print(f"sensitivity: {len(records)} records x {args.replicates} replicates per null in {time.time() - started:.0f} s; "
          f"files in {out_dir / 'sensitivity'}")
    return 0


def exploratory_r7(args):
    """Amendment 4: exploratory variant R7 (docs/amendment-4/R7_spec.md), into <out>/r7/. Not part of `run`."""
    from .exploratory.r7 import main as run_r7_cli

    return run_r7_cli(args)


def main(argv=None):
    parser = argparse.ArgumentParser(prog="python -m pipeline")
    sub = parser.add_subparsers(dest="command", required=True)
    p_run = sub.add_parser("run", help="download, load, evaluate, export")
    p_run.add_argument("--data", type=type(DATA_DIR), default=DATA_DIR)
    p_run.add_argument("--out", type=type(OUT_DIR), default=OUT_DIR)
    p_run.add_argument("--skip-download", action="store_true", help="use the files already in --data")
    p_run.add_argument("--workers", type=int, default=None, help="processes for the null (default: all cores)")
    p_run.add_argument("--replicates", type=int, default=N_REPLICATES, help="permutations per record (1000 outside tests)")
    p_run.set_defaults(func=run)
    p_sens = sub.add_parser("sensitivity", help="Amendment 2: sensitivity analysis (reads the corpus in --data)")
    p_sens.add_argument("--data", type=type(DATA_DIR), default=DATA_DIR)
    p_sens.add_argument("--out", type=type(OUT_DIR), default=OUT_DIR)
    p_sens.add_argument("--workers", type=int, default=None)
    p_sens.add_argument("--replicates", type=int, default=N_REPLICATES)
    p_sens.set_defaults(func=sensitivity)
    p_r7 = sub.add_parser("exploratory-r7", help="Amendment 4: exploratory variant R7, no_knots = 0 (reads the corpus in --data)")
    p_r7.add_argument("--data", type=type(DATA_DIR), default=DATA_DIR)
    p_r7.add_argument("--out", type=type(OUT_DIR), required=True, help="output directory, outside the repository")
    p_r7.add_argument("--workers", type=int, default=None)
    p_r7.add_argument("--replicates", type=int, default=N_REPLICATES)
    p_r7.set_defaults(func=exploratory_r7)
    args = parser.parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
