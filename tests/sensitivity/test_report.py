# test_report.py: every row of every table is reported and labeled, after the primary analysis (docs/specs/sensitivity.md F3).
from pipeline.sensitivity import SPECS


def test_all_rows_reported_and_labeled(sens_run):
    text = (sens_run["out"] / "sensitivity" / "report.md").read_text(encoding="utf-8")
    first_primary = text.index("Primary analysis (Amendment 1)")
    sections = [line for line in text.splitlines() if line.startswith("# ")]
    assert sections[0] == "# Primary analysis (Amendment 1)"
    assert all("sensitivity analysis (Amendment 2)" in s for s in sections[1:])
    assert first_primary < text.index("sensitivity analysis (Amendment 2)")
    for name in SPECS:
        assert text.count(f"| {name} |") == 2  # one row per segmentation
    for null in ("N0", "N1", "N2", "N3"):
        assert f"- {null} QU1001 S1" in text and f"- {null} corpus S2" in text
    assert "| 13 | S2 |" in text and "| 40.0 | S1 |" in text
