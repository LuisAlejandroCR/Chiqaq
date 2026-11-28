# search_index.py: builds web/public/data/search-index.json, the in-browser search index, from the published
# views (web/public/data/*.json) and the external source list (pipeline/sources/external.json).
# Figures are copied from the JSON, never typed. Only stdlib; shared helpers are used by verify_search.py.
import argparse
import json
import re
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "web" / "public" / "data"
EXTERNAL = ROOT / "pipeline" / "sources" / "external.json"
INDEX_NAME = "search-index.json"
PREREG_URL = "PREREGISTRO.md#errata"
VIEW_RE = re.compile(r"^(QU[0-9]{4,5})(?:-(KH[0-9]{4}))?\.(S1|S2)\.json$")
SEGS = ("S1", "S2")

REASON_LABELS = {
    "color_missing": ("color missing", "color ausente"),
    "no_level1_cords": ("no level-1 cords", "sin cuerdas de nivel 1"),
    "null_value_in_block": ("null value in a block", "valor nulo en un bloque"),
    "null_value_in_candidate_stretch": ("null value in the candidate stretch", "valor nulo en el tramo candidato"),
}


def fmt(x):
    """Display form of a probability, shared with the verifier so text and figure cannot drift.
    Decimal point in both languages, as the web's own fmt (es-PE uses the point)."""
    return "n/a" if x is None else f"{x:.3f}"


def reason_label(reason):
    en, es = REASON_LABELS.get(reason, (reason.replace("_", " "), reason.replace("_", " ")))
    return {"en": en, "es": es}


def load_json(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def external_sources(path=EXTERNAL):
    """Sources that declare a license; anything else is dropped here, not only documented."""
    return [s for s in load_json(path)["sources"] if s.get("license") and s.get("license_url")]


def null_figures(view):
    n = view.get("null")
    return (n["p"], n["p_bh"]) if n else (None, None)


def seg_record(view, name):
    p, p_bh = null_figures(view)
    rec = {"status": view["status"], "reason": view["reason"], "p": p, "p_bh": p_bh, "view": name}
    if view["reason"]:
        rec["reason_label"] = reason_label(view["reason"])
    return rec


NA_CONTROL = {"en": "not applicable (control, outside the BH family)", "es": "no aplica (control, fuera de la familia BH)"}


def null_item(seg, p, p_bh, url, control=False):
    """The control is outside the BH family, so its text never presents a BH-adjusted p as a figure."""
    if control:
        text = {
            "en": f"Against the permutation null ({seg}): p = {fmt(p)}, BH-adjusted p: {NA_CONTROL['en']}.",
            "es": f"Frente al nulo de permutaciones ({seg}): p = {fmt(p)}, p ajustado BH: {NA_CONTROL['es']}.",
        }
    else:
        text = {
            "en": f"Against the permutation null ({seg}): p = {fmt(p)}, BH-adjusted p = {fmt(p_bh)}.",
            "es": f"Frente al nulo de permutaciones ({seg}): p = {fmt(p)}, p ajustado BH = {fmt(p_bh)}.",
        }
    return {"kind": "null", "segmentation": seg, "figures": {"p": p, "p_bh": p_bh}, "text": text, "url": url}


def erratum_item():
    return {
        "kind": "erratum",
        "text": {
            "en": "Erratum 1 of the preregistration corrects how the negative control was computed; read it before citing the control.",
            "es": "La fe de erratas 1 del preregistro corrige cómo se calculó el control negativo; leerla antes de citar el control.",
        },
        "url": PREREG_URL,
    }


def origin_items(sources):
    return [{
        "kind": "external", "relation": "origin", "source_id": s["id"],
        "text": {
            "en": f"Cord data comes from {s['name']} ({s['license']} license); no divergence from it is recorded here.",
            "es": f"Los datos de cuerdas vienen de {s['name']} (licencia {s['license']}); aquí no se registra ninguna divergencia con ella.",
        },
        "url": s["url"],
    } for s in sources if s.get("origin_of_cord_data")]


def khipu_entries(data_dir, corpus, sources, generated):
    """One entry per (QU, KH) found in the published views, plus the corpus' lowest-p record."""
    groups = {}
    for path in sorted(Path(data_dir).glob("*.json")):
        m = VIEW_RE.match(path.name)
        if m:
            groups.setdefault((m.group(1), m.group(2)), {})[m.group(3)] = (path.name, load_json(path))
    control_id = corpus["control"]["id"]
    entries = {}
    for (qu, kh), segs in groups.items():
        is_control = qu == control_id and kh is None
        contrast = []
        for seg in SEGS:
            if seg in segs:
                p, p_bh = null_figures(segs[seg][1])
                if p is not None:
                    contrast.append(null_item(seg, p, p_bh, f"data/{segs[seg][0]}", is_control))
        if is_control:
            contrast.append(erratum_item())
        else:
            contrast += origin_items(sources)
        entries[(qu, kh)] = {
            "type": "khipu", "id": qu if kh is None else f"{qu}-{kh}", "qu": qu, "kh": kh,
            "collection": None, "provenance": None, "control": is_control,
            "segmentations": {seg: seg_record(segs[seg][1], segs[seg][0]) for seg in SEGS if seg in segs},
            "contrast": contrast,
            "fuente": {"en": "Chiqaq analysis view", "es": "Vista de análisis de Chiqaq"}, "url": f"data/{next(iter(segs.values()))[0]}", "consultado": generated,
        }
    low = corpus.get("lowest_p")
    if low and (low["id"], low["kh"]) not in entries:
        seg = low["segmentation"]
        rec = {"status": low["status"], "reason": None, "p": low["p"], "p_bh": low["p_bh"], "view": "corpus.json"}
        entries[(low["id"], low["kh"])] = {
            "type": "khipu", "id": f"{low['id']}-{low['kh']}" if low["kh"] else low["id"], "qu": low["id"], "kh": low["kh"],
            "collection": None, "provenance": None, "control": False,
            "segmentations": {seg: rec},
            "contrast": [null_item(seg, low["p"], low["p_bh"], "data/corpus.json")] + origin_items(sources),
            "fuente": {"en": "Chiqaq corpus summary (lowest p)", "es": "Resumen del corpus de Chiqaq (p más baja)"}, "url": "data/corpus.json", "consultado": generated,
        }
    return list(entries.values())


def finding_entries(corpus, generated):
    out = []
    for seg in SEGS:
        s = corpus["segmentations"][seg]
        out.append({
            "type": "finding", "id": f"FINDING-{seg}", "segmentation": seg, "records": corpus["records"],
            "counts": {k: s[k] for k in ("compatible", "not_compatible", "not_evaluable")},
            "reasons": dict(s["not_evaluable_reasons"]), "p_global": s["p_global"], "survivors_bh": s["survivors_bh"],
            "title": {"en": f"Corpus result under segmentation {seg}", "es": f"Resultado del corpus con la segmentación {seg}"},
            "contrast": [erratum_item()],
            "fuente": {"en": "Chiqaq corpus summary", "es": "Resumen del corpus de Chiqaq"}, "url": "data/corpus.json", "consultado": generated,
        })
    return out


def source_entries(sources, consulted):
    return [{
        "type": "source", "id": s["id"], "name": s["name"], "title": s["title"], "identifier": s.get("identifier", ""),
        "license": s["license"], "license_url": s["license_url"],
        "fuente": {"en": s["name"], "es": s["name"]}, "url": s["url"], "consultado": consulted,
    } for s in sources]


def build_index(data_dir=DATA_DIR, external=EXTERNAL, generated=None):
    generated = generated or date.today().isoformat()
    corpus = load_json(Path(data_dir) / "corpus.json")
    ext = load_json(external)
    sources = external_sources(external)
    entries = khipu_entries(data_dir, corpus, sources, generated) + finding_entries(corpus, generated) \
        + source_entries(sources, ext["consulted"])
    return {"schema_version": 1, "generated": generated, "entries": entries}


def write_index(index, data_dir=DATA_DIR):
    path = Path(data_dir) / INDEX_NAME
    path.write_text(json.dumps(index, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return path


def main(argv=None):
    ap = argparse.ArgumentParser(prog="python -m pipeline.search_index", description="Build the search index.")
    ap.add_argument("--data", type=Path, default=DATA_DIR)
    ap.add_argument("--external", type=Path, default=EXTERNAL)
    ap.add_argument("--date", default=None, help="ISO date for 'generated' and internal 'consultado' (default: today)")
    args = ap.parse_args(argv)
    path = write_index(build_index(args.data, args.external, args.date), args.data)
    print(f"wrote {path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
