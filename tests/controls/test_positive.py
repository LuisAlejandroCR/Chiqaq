# test_positive.py: QU1001 must be compatible and strong; otherwise the run stops with a message (ranking-and-null.md D1).
import json
from pathlib import Path

from pipeline import __main__ as cli
from pipeline.rule import COMPATIBLE, evaluate
from pipeline.load import cords_from_view
from conftest import FIXTURE


def test_control_compatible_under_both_segmentations_and_strong(control_cords):
    ev = evaluate(control_cords)
    assert ev.s1.status == COMPATIBLE and ev.s2.status == COMPATIBLE and ev.strong


def test_run_stops_when_the_control_fails(tmp_path, monkeypatch, capsys):
    view = json.loads(FIXTURE.read_text(encoding="utf-8"))
    for c in view["cords"]:
        c["color"] = "W"  # no alternation left: not a model of the signature
    broken = tmp_path / "QU1001.json"
    broken.write_text(json.dumps(view), encoding="utf-8")
    monkeypatch.setattr(cli, "CONTROL_FIXTURE", broken)
    code = cli.main(["run", "--data", str(tmp_path / "nodata"), "--out", str(tmp_path / "out"),
                     "--skip-download", "--replicates", "3", "--workers", "1"])
    assert code != 0
    assert "positive control failed" in capsys.readouterr().out
    assert not list((tmp_path / "out").glob("summary.json"))  # no corpus was reported
