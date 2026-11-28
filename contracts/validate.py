# validate.py: checks khipu view JSON files against khipu_view.schema.json plus the rules a
# schema cannot express (cord order, group sums, nulls never imputed). With no arguments it
# runs every fixture: valid ones must pass and invalid ones must fail.
import json
import sys
from pathlib import Path

from jsonschema import Draft202012Validator

HERE = Path(__file__).resolve().parent
SCHEMA = json.loads((HERE / "khipu_view.schema.json").read_text(encoding="utf-8"))
VALIDATOR = Draft202012Validator(SCHEMA)


def semantic_errors(view):
    """Rules beyond the schema: strictly increasing orders and group sums that respect nulls."""
    errors = []
    cords = view["cords"]
    orders = [c["order"] for c in cords]
    if any(b <= a for a, b in zip(orders, orders[1:])):
        errors.append("cord orders must be strictly increasing")
    by_order = {c["order"]: c["value"] for c in cords}
    for g in view["groups"]:
        if g["from"] > g["to"]:
            errors.append(f"group {g['seg']} {g['from']}-{g['to']}: from > to")
            continue
        in_range = [o for o in orders if g["from"] <= o <= g["to"]]
        if not in_range:
            errors.append(f"group {g['seg']} {g['from']}-{g['to']}: no cords in range")
            continue
        values = [by_order[o] for o in in_range]
        expected = None if None in values else sum(values)
        if g["sum"] != expected:
            errors.append(f"group {g['seg']} {g['from']}-{g['to']}: sum {g['sum']} != {expected}")
    nul = view.get("null")
    if nul and nul["bins"] and sum(nul["bins"]) != nul["n"]:
        errors.append(f"null.bins sum {sum(nul['bins'])} != null.n {nul['n']}")
    return errors


def check(path):
    """Return the list of problems found in one JSON file (empty means valid)."""
    try:
        view = json.loads(Path(path).read_text(encoding="utf-8"))
    except OSError as exc:
        return [f"cannot read file: {exc.strerror or exc}"]
    except UnicodeDecodeError as exc:
        return [f"not UTF-8 text: {exc.reason}"]
    except json.JSONDecodeError as exc:
        return [f"not JSON: {exc}"]
    errors = [f"{'/'.join(map(str, e.absolute_path)) or '<root>'}: {e.message}" for e in VALIDATOR.iter_errors(view)]
    return errors or semantic_errors(view)


def main(argv):
    if argv:
        results = {a: check(a) for a in argv}
        for name, errs in results.items():
            print(f"{'FAIL' if errs else 'PASS'}  {name}" + (f"  ({errs[0]})" if errs else ""))
        return 1 if any(results.values()) else 0
    bad = 0
    for kind, want_valid in (("valid", True), ("invalid", False)):
        files = sorted((HERE / "fixtures" / kind).glob("*.json"))
        if not files:
            print(f"no fixtures in {kind}/")
            bad += 1
        for f in files:
            errs = check(f)
            ok = (not errs) == want_valid
            bad += not ok
            verdict = "accepted" if not errs else "rejected"
            note = "" if not errs else f"  ({errs[0]})"
            print(f"{'OK  ' if ok else 'BAD '} {kind}/{f.name}: {verdict}{note}")
    print("RESULT:", "PASS" if bad == 0 else f"FAIL ({bad} wrong)")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
