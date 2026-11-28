# test_frozen_design.py: the run uses exactly the design frozen in Amendment 2 (docs/specs/sensitivity.md F1-F2).
import subprocess

from conftest import ROOT
from pipeline.nulls import N_REPLICATES, SEED
from pipeline.sensitivity import CURVE_NOISE, CURVE_REPLICATES, CURVE_SWAPS, NULL_SPECS, NULLS, SPECS


def test_design_matches_amendment():
    assert list(NULLS) == ["N0", "N1", "N2", "N3"]
    assert list(SPECS) == ["R0", "R1", "R2", "R3", "R4", "R5", "R6"]
    assert NULL_SPECS["N0"] == tuple(SPECS) and NULL_SPECS["N2"] == tuple(SPECS)
    assert tuple(CURVE_SWAPS) == tuple(range(14))
    assert tuple(CURVE_NOISE) == (0, 0.025, 0.05, 0.10, 0.20, 0.40)
    assert (N_REPLICATES, CURVE_REPLICATES, SEED) == (1000, 200, 1549)


def test_amendment_precedes_results():
    marker = "Amendment 2: post hoc sensitivity analysis"
    sha = subprocess.run(["git", "log", "--format=%H", "-1", f"-S{marker}", "--", "PREREGISTRO.md"], cwd=ROOT,
                         capture_output=True, text=True, check=True).stdout.strip()
    assert sha
    done = subprocess.run(["git", "merge-base", "--is-ancestor", sha, "HEAD"], cwd=ROOT)
    assert done.returncode == 0
