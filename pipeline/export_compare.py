# export_compare.py: turns the per-segmentation views of a full analysis run into the compare data of the web:
# one compact index (every khipu, status, score, p, p_bh, observed per S1/S2) and one file per khipu loaded on demand.
# Every figure is copied from the source view, never recomputed; expand() rebuilds the original view field by field.
import argparse
import json
import sys
from pathlib import Path

SOURCE = "dev/analisis@80319cc, n=1000, seed 1549"
SEGS = ("S1", "S2")
PER_SEG = ("status", "reason", "score", "null", "rank", "placeholder")
SHARED = ("id", "kh", "cords", "groups")


def key_of(view):
    """File stem of a khipu: QU-KH, or the QU alone when the record has no KH."""
    return view["id"] if view["kh"] is None else f"{view['id']}-{view['kh']}"


def khipu_doc(s1, s2):
    """One document per khipu: what S1 and S2 share once, plus what is specific to each segmentation."""
    for field in SHARED:
        if s1[field] != s2[field]:
            raise ValueError(f"{key_of(s1)}: {field} differs between S1 and S2, cannot share it")
    if s1["segmentation"] != "S1" or s2["segmentation"] != "S2":
        raise ValueError(f"{key_of(s1)}: expected the S1 and S2 views")
    doc = {field: s1[field] for field in SHARED}
    for seg, view in zip(SEGS, (s1, s2)):
        doc[seg] = {field: view[field] for field in PER_SEG}
    return doc


def expand(doc, seg):
    """The original view of one segmentation, rebuilt from the khipu document."""
    view = {field: doc[field] for field in SHARED}
    view["segmentation"] = seg
    view.update(doc[seg])
    return view


def index_entry(doc):
    entry = {"id": doc["id"], "kh": doc["kh"]}
    for seg in SEGS:
        s = doc[seg]
        nl = s["null"]
        entry[seg] = {
            "status": s["status"],
            "reason": s["reason"],
            "score": s["score"],
            "p": None if nl is None else nl["p"],
            "p_bh": None if nl is None else nl["p_bh"],
            "observed": None if nl is None else nl["observed"],
        }
    return entry


def dump(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + "\n"


def export(src, out, source=SOURCE):
    src, out = Path(src), Path(out)
    out.mkdir(parents=True, exist_ok=True)
    docs = []
    for path in sorted(src.glob("*.S1.json")):
        mate = path.with_name(path.name.replace(".S1.json", ".S2.json"))
        if not mate.exists():
            raise FileNotFoundError(f"{path.name} has no S2 view")
        s1 = json.loads(path.read_text(encoding="utf-8"))
        s2 = json.loads(mate.read_text(encoding="utf-8"))
        docs.append((key_of(s1), khipu_doc(s1, s2)))
    index = {"source": source, "count": len(docs), "entries": [index_entry(d) for _, d in docs]}
    (out / "index.json").write_text(dump(index), encoding="utf-8")
    for key, doc in docs:
        (out / f"{key}.json").write_text(dump(doc), encoding="utf-8")
    return len(docs)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--src", required=True, help="directory with the *.S1.json / *.S2.json views of a full run")
    ap.add_argument("--out", required=True, help="output directory, normally web/public/data/compare/")
    ap.add_argument("--source", default=SOURCE, help="provenance string written to the index")
    a = ap.parse_args(argv)
    n = export(a.src, a.out, a.source)
    total = sum(p.stat().st_size for p in Path(a.out).glob("*.json"))
    print(f"{n} khipus, {n + 1} files, {total} bytes in {a.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
