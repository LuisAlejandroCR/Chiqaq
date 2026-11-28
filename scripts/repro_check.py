# repro_check.py: re-runs the primary pipeline and the Amendment 3 scripts from scratch into a scratch
# directory and compares them field by field with the committed files; never writes inside the repo.
# Usage: python scripts/repro_check.py [--run] [--out DIR] [--sensitivity-log FILE]. Without --run it
# compares an existing output directory (default: a previous run in --out). Ends with RESULT: PASS|FAIL.
# Needs the pinned corpus in data/ (python -m pipeline run downloads it, hash-checked) and scipy/numpy.
import argparse
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web" / "public" / "data"
A3 = ROOT / "docs" / "amendment-3"
A3_SCRIPTS = {  # script -> extra args; the two others need inputs the repo does not download
    "cotas_y_curva_k.py": [],
    "holdout_potencia.py": [],
    "predictiva_previa.py": [str(ROOT / "data" / "medium" / "quipus.sqlite")],
}
failures = []


def check(label, got, want):
    ok = got == want
    print(f"{'ok  ' if ok else 'DIFF'} {label}: {got!r}" + ("" if ok else f" != versioned {want!r}"))
    if not ok:
        failures.append(label)


def load(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def compare_primary(out):
    summary, corpus = load(out / "summary.json"), load(WEB / "corpus.json")
    check("records", summary["records"], corpus["records"])
    check("source", f"{summary['source']['repo']}@{summary['source']['commit'][:7]}", corpus["source"])
    check("shuffles", summary["primary"]["n"], corpus["shuffles"])
    check("seed", summary["primary"]["seed"], corpus["seed"])
    check("q", summary["primary"]["q"], corpus["q"])
    for seg in ("S1", "S2"):
        s, p, c = summary["segmentations"][seg], summary["primary"]["segmentations"][seg], corpus["segmentations"][seg]
        got = {k: s[k] for k in ("compatible", "not_compatible", "not_evaluable", "not_evaluable_reasons")}
        got.update(evaluable=p["evaluable"], survivors_bh=p["survivors_bh"], p_global=p["p_global"])
        for key, value in got.items():
            check(f"{seg}.{key}", value, c[key])
    check("control", summary["control"], corpus["control"])
    ties = []  # every not_compatible view at the minimum p; S1 and S2 of one record can tie
    for path in sorted(out.glob("QU*.S[12].json")):
        v = load(path)
        p = (v.get("null") or {}).get("p")
        if v["status"] != "not_compatible" or p is None:
            continue
        if not ties or p < ties[0][0]:
            ties = [(p, v)]
        elif p == ties[0][0]:
            ties.append((p, v))
    want = corpus["lowest_p"]
    cands = [{"id": v["id"], "kh": v["kh"], "segmentation": v["segmentation"], "status": v["status"],
              "observed": round(v["null"]["observed"], 4), "p": v["null"]["p"], "p_bh": v["null"]["p_bh"]} for _, v in ties]
    print(f"     views at the minimum p: {[(c['id'], c['kh'], c['segmentation']) for c in cands]}")
    check("lowest_p (versioned view is among the minimum-p views)", want in cands, True)
    for seg in ("S1", "S2"):
        a, b = out / f"QU1001.{seg}.json", WEB / f"QU1001.{seg}.json"
        check(f"QU1001.{seg}.json bytes", a.read_bytes() == b.read_bytes(), True)
        print(f"     QU1001.{seg} p = {load(a)['null']['p']:.4f}")


def compare_sensitivity(out):
    """Amendment 2 outputs are not committed; the committed reference is the Erratum 1 table in PREREGISTRO.md."""
    report = out / "sensitivity" / "report.md"
    if not report.exists():
        print("skip sensitivity: run `python -m pipeline sensitivity --out DIR` first (about 16 min)")
        return
    text, prereg = report.read_text(encoding="utf-8"), (ROOT / "PREREGISTRO.md").read_text(encoding="utf-8")
    for label, frag, row in (("S1", "gate 0.061 [0.04698, 0.07767] (61/1000", "| S1 | 61 / 1,000 | 6.1 % | 4.7-7.8 % |"),
                             ("S2", "gate 0.102 [0.08394, 0.1224] (102/1000", "| S2 | 102 / 1,000 | 10.2 % | 8.4-12.2 % |")):
        check(f"sensitivity N0 QU1001 {label} gate", frag in text, True)
        check(f"PREREGISTRO erratum row {label}", row in prereg, True)
    for seg in ("S1", "S2"):
        check(f"sensitivity R0 {seg} baskets", f"| R0 | Preregistered rule | Reference | {seg} | 0 / 455 / 150 |" in text, True)
    check("sensitivity corpus N0 S1 compatible", "gate 2.198e-06 [5.564e-08, 1.225e-05] (1/455000" in text, True)


def compare_amendment3():
    tmp = Path(tempfile.mkdtemp(prefix="a3_"))
    try:
        for script, args in A3_SCRIPTS.items():
            shutil.copy(A3 / script, tmp / script)
            flags = [] if script.startswith(("cotas", "predictiva")) else ["-I"]
            res = subprocess.run([sys.executable, *flags, script, *args], cwd=tmp, capture_output=True, text=True)
            stem = script[:-3]
            check(f"{script} exit code", res.returncode, 0)
            check(f"{stem}_out.json bytes", (tmp / f"{stem}_out.json").read_bytes() == (A3 / f"{stem}_out.json").read_bytes(), True)
            (tmp / f"{stem}_stdout.txt").write_text(res.stdout, encoding="utf-8")
            if (A3 / f"{stem}_stdout.txt").exists():
                same = res.stdout.replace("\r\n", "\n") == (A3 / f"{stem}_stdout.txt").read_text(encoding="utf-8").replace("\r\n", "\n")
                check(f"{stem}_stdout.txt text", same, True)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    print("skip auditoria_seleccion.py, prioridad_digitalizacion.py: need okr-kh-numbers.csv and khipu.db, not defined by the repo")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--run", action="store_true", help="run `python -m pipeline run` into --out first (about 7 min)")
    ap.add_argument("--out", type=Path, required=True, help="scratch output directory, outside the repo")
    args = ap.parse_args()
    out = args.out.resolve()
    if ROOT in out.parents or out == ROOT:
        print("refusing to write inside the repo")
        return 2
    if args.run:
        out.mkdir(parents=True, exist_ok=True)
        code = subprocess.run([sys.executable, "-m", "pipeline", "run", "--out", str(out)], cwd=ROOT).returncode
        check("pipeline run exit code", code, 0)
    compare_primary(out)
    compare_sensitivity(out)
    compare_amendment3()
    print("RESULT: " + ("FAIL (" + ", ".join(failures) + ")" if failures else "PASS"))
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
