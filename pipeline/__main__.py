# __main__.py: command line of the pipeline. `python -m pipeline run` downloads, loads, applies the
# rule, exports one view per khipu and segmentation, and prints the three baskets.
import argparse
import json
import sys

from . import CONTROL_FIXTURE, DATA_DIR, OUT_DIR, SOURCE_COMMIT, SOURCE_REPO
from .download import download
from .export import basket_lines, build_view, summarize, write_view
from .load import cords_from_view, load_catalog, load_records
from .rule import COMPATIBLE, evaluate


def run_control(fixture, out_dir):
    """Apply the rule to the public QU1001 model and export its two views."""
    view = json.loads(fixture.read_text(encoding="utf-8"))
    cords = cords_from_view(view)
    evaluation = evaluate(cords)
    for seg in ("S1", "S2"):
        write_view(out_dir, build_view(view["id"], view["kh"], cords, evaluation, seg, {}))
    return {"id": view["id"], "S1": evaluation.s1.status, "S2": evaluation.s2.status, "strong": evaluation.strong}


def run(args):
    out_dir = args.out
    out_dir.mkdir(parents=True, exist_ok=True)
    verified = {} if args.skip_download else download(args.data)
    if args.skip_download:
        print("download: skipped")
    else:
        print("download: ok " + ", ".join(f"{k} sha256={v[:12]}" for k, v in verified.items()))
    control = run_control(CONTROL_FIXTURE, out_dir)
    print(f"control {control['id']}: S1={control['S1']} S2={control['S2']} strong={control['strong']}")
    catalog = load_catalog(args.data / "large" / "csv" / "okr_ascher_color_dc.csv")
    records = load_records(args.data / "medium" / "quipus.sqlite")
    results = [(r, evaluate(r.cords)) for r in records]
    for record, evaluation in results:
        for seg in ("S1", "S2"):
            write_view(out_dir, build_view(record.quipu_id, record.kh, record.cords, evaluation, seg, catalog))
    source = {"repo": SOURCE_REPO, "commit": SOURCE_COMMIT, "files": verified}
    summary = summarize(results, control, source)
    (out_dir / "summary.json").write_text(json.dumps(summary, indent=1) + "\n", encoding="utf-8")
    print("\n".join(basket_lines(summary)))
    return 0 if control["S1"] == COMPATIBLE and control["S2"] == COMPATIBLE else 1


def main(argv=None):
    parser = argparse.ArgumentParser(prog="python -m pipeline")
    sub = parser.add_subparsers(dest="command", required=True)
    p_run = sub.add_parser("run", help="download, load, evaluate, export")
    p_run.add_argument("--data", type=type(DATA_DIR), default=DATA_DIR)
    p_run.add_argument("--out", type=type(OUT_DIR), default=OUT_DIR)
    p_run.add_argument("--skip-download", action="store_true", help="use the files already in --data")
    p_run.set_defaults(func=run)
    args = parser.parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
