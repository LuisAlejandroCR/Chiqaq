# check_notebook.py: runs notebooks/validacion.ipynb end to end in a throwaway venv outside the repo and
# compares every figure it prints with web/public/data/corpus.json and with the Erratum 1 table parsed from PREREGISTRO.md.
# Ends with RESULT: PASS|FAIL. PREREGISTRO.md can be pointed elsewhere with CHIQAQ_PREREG (used to test the check itself).
# Usage: python scripts/check_notebook.py [--fast] [--keep-venv DIR]   (--fast: sample only, never a PASS for the corpus)
import argparse
import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
NOTEBOOK = ROOT / "notebooks" / "validacion.ipynb"
CORPUS = ROOT / "web" / "public" / "data" / "corpus.json"
RUNNER_PINS = ["nbclient==0.11.0", "nbformat==5.11.1", "ipykernel==7.3.0"]
MARK = "FIGURES_JSON:"
PREREG = Path(os.environ.get("CHIQAQ_PREREG") or ROOT / "PREREGISTRO.md")


def control_expected(text):
    """{segmentation: (compatible, trials)} from the Erratum 1 table (null of section 6, QU1001, 1,000 shuffles)."""
    erratum = text.split("**Erratum 1", 1)[1]
    rows = re.findall(r"^\|\s*(S[12])\s*\|\s*([\d,]+)\s*/\s*([\d,]+)\s*\|", erratum, re.M)
    return {seg: (int(k.replace(",", "")), int(n.replace(",", ""))) for seg, k, n in rows}


def run_notebook():
    """Inner mode (inside the venv): execute every cell, return (figures, number of png outputs)."""
    import nbformat
    from nbclient import NotebookClient

    nb = nbformat.read(NOTEBOOK, as_version=4)
    NotebookClient(nb, timeout=3600, kernel_name="python3", resources={"metadata": {"path": str(NOTEBOOK.parent)}}).execute()
    figures, pngs = None, 0
    for cell in nb.cells:
        if cell.cell_type != "code":
            continue
        for out in cell.get("outputs", []):
            if out.output_type == "error":
                raise RuntimeError(out.ename)
            pngs += "image/png" in out.get("data", {})
            text = out.get("text", "")
            for line in text.splitlines():
                if line.startswith(MARK):
                    figures = json.loads(line[len(MARK):])
    return figures, pngs


def compare(figures, pngs, fast):
    """List of mismatches between the notebook's figures and the committed ones."""
    bad = []

    def expect(name, got, want):
        if got != want:
            bad.append(f"{name}: notebook {got!r} != expected {want!r}")

    if figures is None:
        return ["the notebook printed no FIGURES_JSON line"]
    expect("png charts", pngs >= 1, True)
    expect("QU1001 original S1/S2", figures["control_original"], {"S1": "compatible", "S2": "compatible", "strong": True})
    expect("seed", figures["seed"], 1549)
    table = control_expected(PREREG.read_text(encoding="utf-8"))
    expect("Erratum 1 table has S1 and S2 rows", sorted(table), ["S1", "S2"])
    for seg, (k, n) in table.items():
        expect(f"QU1001 shuffles {seg} compatible", figures["control"][seg]["compatible"], k)
        expect(f"QU1001 shuffles {seg} n", figures["control"][seg]["n"], n)
    if fast:
        expect("fast sample uses fewer records", figures["records"] < 605, True)
        return bad
    corpus = json.loads(CORPUS.read_text(encoding="utf-8"))
    expect("QU1001 strong", figures["control_original"]["strong"], corpus["control"]["strong"])
    expect("records", figures["records"], corpus["records"])
    expect("shuffles", figures["shuffles"], corpus["shuffles"])
    for seg, want in corpus["segmentations"].items():
        got = figures["segmentations"][seg]
        for key in ("compatible", "not_compatible", "not_evaluable", "not_evaluable_reasons", "evaluable", "survivors_bh"):
            expect(f"{seg}.{key}", got[key], want[key])
        expect(f"{seg}.p_global", round(got["p_global"], 6), round(want["p_global"], 6))
    want = corpus["lowest_p"]  # the notebook lists every record at the minimum; corpus.json's must be one of them
    key = lambda d: (d["id"], d["kh"], d["segmentation"], round(d["p"], 9), round(d["p_bh"], 9))
    expect("lowest_p among the notebook's minima", key(want) in [key(d) for d in figures["lowest_p"]], True)
    return bad


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--inner", action="store_true", help=argparse.SUPPRESS)
    parser.add_argument("--fast", action="store_true", help="sample of the corpus (about 30 s); not a corpus check")
    parser.add_argument("--keep-venv", help="directory of a venv to create and reuse (default: a temp dir, deleted)")
    args = parser.parse_args()
    if args.inner:
        figures, pngs = run_notebook()
        print(json.dumps({"figures": figures, "pngs": pngs}))
        return 0

    holder = None if args.keep_venv else tempfile.TemporaryDirectory(prefix="chiqaq-nb-")
    venv = Path(args.keep_venv or holder.name) / "venv"
    if ROOT in venv.resolve().parents:
        print("RESULT: FAIL (the venv must live outside the repository)")
        return 1
    py = venv / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    try:
        if not py.exists():
            subprocess.run([sys.executable, "-m", "venv", str(venv)], check=True)
            subprocess.run([str(py), "-m", "pip", "install", "-q", "-r", str(ROOT / "requirements-dev.txt"), *RUNNER_PINS], check=True)
        env = {**os.environ, "CHIQAQ_NOTEBOOK_FAST": "1" if args.fast else "0"}
        proc = subprocess.run([str(py), str(Path(__file__).resolve()), "--inner"], env=env, capture_output=True, text=True)
        if proc.returncode != 0:
            print(proc.stdout[-2000:], proc.stderr[-4000:])
            print("RESULT: FAIL (the notebook did not run to the end)")
            return 1
        payload = json.loads(proc.stdout.strip().splitlines()[-1])
    finally:
        if holder:
            holder.cleanup()
    bad = compare(payload["figures"], payload["pngs"], args.fast)
    figures = payload["figures"]
    print(f"notebook ran {figures['records']} records x {figures['shuffles']} shuffles in {figures['elapsed_s']} s")
    for line in bad:
        print("MISMATCH", line)
    if bad:
        print("RESULT: FAIL")
        return 1
    print("RESULT: PASS" + (" (fast sample: corpus figures not compared)" if args.fast else ""))
    return 0


if __name__ == "__main__":
    sys.exit(main())
