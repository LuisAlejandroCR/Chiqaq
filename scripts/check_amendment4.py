# check_amendment4.py: verifier of Amendment 4. Checks that the R7 specification was committed before any
# code under pipeline/exploratory/, that its SHA-256 matches, that PREREGISTRO.md only gained lines against
# origin/main, that `python -m pipeline run` still reproduces web/public/data/corpus.json, that
# docs/amendment-4/R7_results.md equals a fresh R7 run, and that pytest did not lose tests. Ends with RESULT: PASS|FAIL.
# Usage: python scripts/check_amendment4.py --out DIR [--data DIR] [--reuse] [--no-pytest]
#        --out is a scratch directory outside the repo; --reuse compares runs already in --out instead of re-running.
import argparse
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web" / "public" / "data"
SPEC = "docs/amendment-4/R7_spec.md"
RESULTS = ROOT / "docs" / "amendment-4" / "R7_results.md"
BASE = "origin/main"  # the base branch; its collected test count is the floor
failures = []


def check(label, ok, detail=""):
    print(f"{'ok  ' if ok else 'FAIL'} {label}" + (f": {detail}" if detail else ""))
    if not ok:
        failures.append(label)


def git(*args):
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, encoding="utf-8").stdout


def check_order():
    spec = git("log", "--reverse", "--format=%H %ct", "--", SPEC).split("\n")[0].split()
    code = git("log", "--reverse", "--format=%H %ct", "--", "pipeline/exploratory/").split("\n")[0].split()
    if not spec or not code:
        check("spec and exploratory code are both committed", False, f"spec={spec} code={code}")
        return None
    ancestor = subprocess.run(["git", "merge-base", "--is-ancestor", spec[0], code[0]], cwd=ROOT).returncode == 0
    check("spec commit is an ancestor of the first commit touching pipeline/exploratory/",
          ancestor and spec[0] != code[0] and int(spec[1]) <= int(code[1]), f"spec {spec[0][:7]} -> code {code[0][:7]}")
    return spec[0]


def check_hash(spec_commit):
    want = (ROOT / "docs" / "amendment-4" / "R7_spec.sha256").read_text(encoding="utf-8").split()[0]
    lf = (ROOT / SPEC).read_bytes().replace(b"\r\n", b"\n")
    check("SHA-256 of R7_spec.md matches R7_spec.sha256", hashlib.sha256(lf).hexdigest() == want, want[:16])
    if spec_commit:
        changed = git("diff", "--name-only", spec_commit, "HEAD", "--", SPEC, "docs/amendment-4/R7_spec.sha256").strip()
        check("R7_spec.md and its hash unchanged since the freeze commit", changed == "", changed)


def check_prereg():
    diff = git("diff", "origin/main", "--", "PREREGISTRO.md").splitlines()
    removed = [l for l in diff if l.startswith("-") and not l.startswith("---")]
    added = [l for l in diff if l.startswith("+") and not l.startswith("+++")]
    check("PREREGISTRO.md only adds lines against origin/main", not removed and bool(added),
          f"+{len(added)} -{len(removed)}")
    text = (ROOT / "PREREGISTRO.md").read_text(encoding="utf-8")
    a4 = text.find("**Amendment 4:")
    check("Amendment 4 sits inside Amendments, before Errata", 0 < text.find("## Amendments") < a4 < text.find("## Errata"))


def run(cmd):
    print("run:", " ".join(cmd), flush=True)
    res = subprocess.run(cmd, cwd=ROOT)
    return res.returncode


def load(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def check_primary(out):
    """Field comparison with the versioned corpus.json (the same fields as the clean-run reproduction check)."""
    summary, corpus = load(out / "summary.json"), load(WEB / "corpus.json")
    same = []
    same.append(("records", summary["records"], corpus["records"]))
    same.append(("source", f"{summary['source']['repo']}@{summary['source']['commit'][:7]}", corpus["source"]))
    same.append(("shuffles", summary["primary"]["n"], corpus["shuffles"]))
    same.append(("seed", summary["primary"]["seed"], corpus["seed"]))
    same.append(("q", summary["primary"]["q"], corpus["q"]))
    for seg in ("S1", "S2"):
        s, p, c = summary["segmentations"][seg], summary["primary"]["segmentations"][seg], corpus["segmentations"][seg]
        got = {k: s[k] for k in ("compatible", "not_compatible", "not_evaluable", "not_evaluable_reasons")}
        got.update(evaluable=p["evaluable"], survivors_bh=p["survivors_bh"], p_global=p["p_global"])
        same += [(f"{seg}.{k}", v, c[k]) for k, v in got.items()]
    same.append(("control", summary["control"], corpus["control"]))
    low = corpus["lowest_p"]
    view = load(out / f"{low['id']}-{low['kh']}.{low['segmentation']}.json")
    same.append(("lowest_p view", {"status": view["status"], "observed": round(view["null"]["observed"], 4),
                                   "p": view["null"]["p"], "p_bh": view["null"]["p_bh"]},
                 {k: low[k] for k in ("status", "observed", "p", "p_bh")}))
    for seg in ("S1", "S2"):
        same.append((f"QU1001.{seg}.json bytes", (out / f"QU1001.{seg}.json").read_bytes(), (WEB / f"QU1001.{seg}.json").read_bytes()))
    bad = [label for label, got, want in same if got != want]
    check("python -m pipeline run reproduces web/public/data/corpus.json", not bad, ", ".join(bad) or f"{len(same)} fields")
    s = summary["segmentations"]
    want = {g: tuple(corpus["segmentations"][g][k] for k in ("compatible", "not_compatible", "not_evaluable")) for g in ("S1", "S2")}
    got = {g: (s[g]["compatible"], s[g]["not_compatible"], s[g]["not_evaluable"]) for g in ("S1", "S2")}
    check("primary baskets equal those of web/public/data/corpus.json", got == want, str(got))


def check_results(out):
    fresh = out / "r7" / "R7_results.md"
    a = fresh.read_text(encoding="utf-8").replace("\r\n", "\n")
    b = RESULTS.read_text(encoding="utf-8").replace("\r\n", "\n")
    check("docs/amendment-4/R7_results.md equals a fresh R7 run", a == b)


def base_test_count():
    """Tests collected on the base branch, from a `git archive` copy outside the repo."""
    import io
    import tarfile
    import tempfile

    raw = subprocess.run(["git", "archive", "--format=tar", BASE], cwd=ROOT, capture_output=True).stdout
    with tempfile.TemporaryDirectory(prefix="a4_base_") as tmp:
        tarfile.open(fileobj=io.BytesIO(raw)).extractall(tmp, filter="data")
        res = subprocess.run([sys.executable, "-m", "pytest", "--collect-only", "-q"], cwd=tmp, capture_output=True, text=True)
    m = re.search(r"(\d+) tests? collected", res.stdout)
    return int(m[1]) if m else None


def check_pytest():
    floor = base_test_count()
    check(f"tests collected on {BASE}", floor is not None, str(floor))
    floor = floor or 10**9
    res = subprocess.run([sys.executable, "-m", "pytest", "-q", "-rs"], cwd=ROOT, capture_output=True, text=True)
    tail = res.stdout.strip().splitlines()[-1] if res.stdout.strip() else ""
    passed = int(m[1]) if (m := re.search(r"(\d+) passed", tail)) else 0
    check(f"pytest: at least {floor} passed (count on {BASE}), no failures, no skips",
          res.returncode == 0 and passed >= floor and "skipped" not in tail and "failed" not in tail, tail)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", type=Path, required=True, help="scratch directory outside the repo")
    ap.add_argument("--data", type=Path, default=ROOT / "data", help="corpus directory (hash-checked by the pipeline)")
    ap.add_argument("--reuse", action="store_true", help="compare the runs already in --out (primary/ and r7run/)")
    ap.add_argument("--no-pytest", action="store_true")
    args = ap.parse_args()
    out = args.out.resolve()
    if ROOT in out.parents or out == ROOT:
        print("--out must be outside the repository")
        return 2
    spec_commit = check_order()
    check_hash(spec_commit)
    check_prereg()
    primary, r7 = out / "primary", out / "r7run"
    if not args.reuse:
        check("python -m pipeline run exits 0",
              run([sys.executable, "-m", "pipeline", "run", "--data", str(args.data), "--out", str(primary)]) == 0)
        check("python -m pipeline exploratory-r7 exits 0",
              run([sys.executable, "-m", "pipeline", "exploratory-r7", "--data", str(args.data), "--out", str(r7)]) == 0)
    check_primary(primary)
    check_results(r7)
    if not args.no_pytest:
        check_pytest()
    print(f"\nRESULT: {'FAIL' if failures else 'PASS'}" + (f" ({len(failures)} check(s): {', '.join(failures)})" if failures else ""))
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
