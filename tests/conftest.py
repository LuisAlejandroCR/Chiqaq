# conftest.py: shared pytest helpers of the contract tests (fixture loading, validate-from-dict through the real
# contracts/validate.py check()) and of the analysis tests (the QU1001 control, toy compatible records, a
# validate.py loader, a small Record factory and a shared sensitivity run).
import copy
import importlib.util
import json
import tempfile
from pathlib import Path

import pytest

from contracts import validate as _contract_validate
from pipeline.load import Cord, Record, cords_from_view

ROOT = Path(__file__).resolve().parent.parent
FIXTURES = ROOT / "contracts" / "fixtures"
FIXTURE = FIXTURES / "valid" / "QU1001.json"
VALID_FILES = sorted((FIXTURES / "valid").glob("*.json"))
INVALID_FILES = sorted((FIXTURES / "invalid").glob("*.json"))

# ---- contract tests (tests/unit, tests/invariant, tests/fuzz) ----

_TMP = tempfile.TemporaryDirectory(prefix="chiqaq-qa-")
_PATH = Path(_TMP.name) / "view.json"


def check_view(view):
    """Run validate.check() on a Python object through a real file, as the CLI does."""
    _PATH.write_text(json.dumps(view), encoding="utf-8")
    return _contract_validate.check(_PATH)


def check_bytes(raw):
    """Run validate.check() on raw bytes written to a file."""
    _PATH.write_bytes(raw)
    return _contract_validate.check(_PATH)


def load(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


@pytest.fixture
def valid_view():
    """A fresh deep copy of a fully populated valid view (compatible, with score and null)."""
    return copy.deepcopy(load(FIXTURES / "valid" / "placeholder_compatible_full.json"))


@pytest.fixture
def qu1001():
    return copy.deepcopy(load(FIXTURE))


@pytest.fixture
def not_evaluable_view():
    return copy.deepcopy(load(FIXTURES / "valid" / "placeholder_not_evaluable.json"))


# ---- analysis tests (tests/null, tests/ranking, tests/sensitivity, tests/controls) ----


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


def sensitivity_records():
    """A small corpus: two compatible toys, one not compatible, one with a null color, one with a null value
    outside the stretch, and one with a different number of cords (to exercise the donor fallback)."""
    flat = Cord  # shorthand
    nc = [flat(i + 1, "W", 40 * (i + 1), i + 1) for i in range(9)]
    miss = list(toy_cords())
    miss[6] = flat(7, None, 240, 7)
    nullv = list(toy_cords(tail=300))
    nullv[6] = flat(7, "Z", None, 7)
    long_toy = list(toy_cords(tail=240)) + [flat(8, "Z", 40, 8), flat(9, "Y", 80, 9)]
    return [make_record("QU0001", toy_cords(), 1, "KH0001"), make_record("QU0002", toy_cords(tail=250), 1, "KH0002"),
            make_record("QU0003", nc, 1, "KH0003"), make_record("QU0004", miss, 1, "KH0004"),
            make_record("QU0005", nullv, 1, "KH0005"), make_record("QU0006", long_toy, 1, "KH0006"),
            make_record("QU0007", (), 1, "KH0007")]


@pytest.fixture(scope="session")
def sens_run(tmp_path_factory):
    """One small sensitivity run (40 replicates per null, full curves), shared by the tests of that module."""
    from pipeline.sensitivity import run_sensitivity

    out = tmp_path_factory.mktemp("sens")
    control = cords_from_view(json.loads(FIXTURE.read_text(encoding="utf-8")))
    records = sensitivity_records()
    files = run_sensitivity(records, control, out, n=40, workers=1)
    return {"out": out, "files": files, "records": records, "control": control, "n": 40}
