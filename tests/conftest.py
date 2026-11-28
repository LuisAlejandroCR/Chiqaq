# conftest.py: shared fixtures of the analysis tests: the QU1001 control, a toy compatible record,
# a loader for contracts/validate.py and a small Record factory.
import importlib.util
import json
from pathlib import Path

import pytest

from pipeline.load import Cord, Record, cords_from_view

ROOT = Path(__file__).resolve().parents[1]
FIXTURE = ROOT / "contracts" / "fixtures" / "valid" / "QU1001.json"


def _load_validate():
    spec = importlib.util.spec_from_file_location("chiqaq_validate_shared", ROOT / "contracts" / "validate.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


@pytest.fixture(scope="session")
def validate():
    return _load_validate()


@pytest.fixture
def control_cords():
    return cords_from_view(json.loads(FIXTURE.read_text(encoding="utf-8")))


def toy_cords(stretch_values=(40,) * 6, tail=240, colors="XYXYXY", tail_color="Z", group_ids=True):
    """Six alternating one-cord groups plus one tail cord; a compatible toy record."""
    cords = [Cord(i + 1, colors[i], v, i + 1 if group_ids else None) for i, v in enumerate(stretch_values)]
    cords.append(Cord(7, tail_color, tail, 7 if group_ids else None))
    return tuple(cords)


def make_record(quipu_id, cords, record_index=1, kh="KH0001"):
    return Record(quipu_id, record_index, kh, tuple(cords))
