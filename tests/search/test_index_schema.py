# test_index_schema.py: search_index.schema.json accepts the valid fixture and the generated index, rejects each
# invalid fixture, and every published entry carries fuente, url and consultado (sources also a license).
import json
from pathlib import Path

import pytest
from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parents[2]
SCHEMA = json.loads((ROOT / "contracts" / "search_index.schema.json").read_text(encoding="utf-8"))
VALIDATOR = Draft202012Validator(SCHEMA)
FIX = ROOT / "contracts" / "fixtures" / "search"
INDEX = ROOT / "web" / "public" / "data" / "search-index.json"
VALID = sorted((FIX / "valid").glob("*.json"))
INVALID = sorted((FIX / "invalid").glob("*.json"))


def errors(path):
    return list(VALIDATOR.iter_errors(json.loads(path.read_text(encoding="utf-8"))))


def test_schema_is_a_valid_schema():
    Draft202012Validator.check_schema(SCHEMA)


@pytest.mark.parametrize("path", VALID, ids=lambda p: p.name)
def test_valid_fixture_passes(path):
    assert errors(path) == []


@pytest.mark.parametrize("path", INVALID, ids=lambda p: p.name)
def test_invalid_fixture_fails(path):
    assert errors(path), f"{path.name} should be rejected"


def test_fixtures_exist():
    assert VALID and len(INVALID) >= 6


def test_generated_index_matches_schema():
    assert errors(INDEX) == []


def test_every_entry_has_source_url_and_date():
    for e in json.loads(INDEX.read_text(encoding="utf-8"))["entries"]:
        assert e["fuente"] and e["url"] and e["consultado"], e["id"]


def test_no_source_without_license():
    for e in json.loads(INDEX.read_text(encoding="utf-8"))["entries"]:
        if e["type"] == "source":
            assert e["license"] and e["license_url"], e["id"]


def test_required_khipus_are_indexed():
    entries = {e["id"]: e for e in json.loads(INDEX.read_text(encoding="utf-8"))["entries"]}
    assert "QU1001" in entries
    low = entries["QU0504-KH0519"]["segmentations"]["S2"]
    assert (round(low["p"], 3), low["p_bh"]) == (0.003, 1.0)


EXPECTED_REASON = {
    "contrast_without_spanish": "'es' is a required property",
    "entry_without_consultado": "'consultado' is a required property",
    "entry_without_fuente": "'fuente' is a required property",
    "entry_without_url": "'url' is a required property",
    "not_evaluable_without_reason": "None is not of type 'string'",
    "p_above_one": "greater than the maximum",
    "source_without_license": "'license' is a required property",
    "unknown_type": "'khipu' was expected",
}


def flat(err):
    yield err.message
    for sub in err.context:
        yield from flat(sub)


@pytest.mark.parametrize("path", INVALID, ids=lambda p: p.name)
def test_invalid_fixture_fails_for_its_named_reason(path):
    messages = [m for err in errors(path) for m in flat(err)]
    assert any(EXPECTED_REASON[path.stem] in m for m in messages), messages[:8]
