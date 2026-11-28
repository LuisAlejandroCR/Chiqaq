# conftest.py: shared pytest helpers for the khipu view contract tests (fixture loading and a
# validate-from-dict helper that goes through the real contracts/validate.py check()).
import copy
import json
import tempfile
from pathlib import Path

import pytest

from contracts import validate

ROOT = Path(__file__).resolve().parent.parent
FIXTURES = ROOT / "contracts" / "fixtures"
VALID_FILES = sorted((FIXTURES / "valid").glob("*.json"))
INVALID_FILES = sorted((FIXTURES / "invalid").glob("*.json"))

_TMP = tempfile.TemporaryDirectory(prefix="chiqaq-qa-")
_PATH = Path(_TMP.name) / "view.json"


def check_view(view):
    """Run validate.check() on a Python object through a real file, as the CLI does."""
    _PATH.write_text(json.dumps(view), encoding="utf-8")
    return validate.check(_PATH)


def check_bytes(raw):
    """Run validate.check() on raw bytes written to a file."""
    _PATH.write_bytes(raw)
    return validate.check(_PATH)


def load(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


@pytest.fixture
def valid_view():
    """A fresh deep copy of a fully populated valid view (compatible, with score and null)."""
    return copy.deepcopy(load(FIXTURES / "valid" / "placeholder_compatible_full.json"))


@pytest.fixture
def qu1001():
    return copy.deepcopy(load(FIXTURES / "valid" / "QU1001.json"))


@pytest.fixture
def not_evaluable_view():
    return copy.deepcopy(load(FIXTURES / "valid" / "placeholder_not_evaluable.json"))
