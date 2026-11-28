# verify_search.py: deterministic check of web/public/data/search-index.json. Compares every figure with its
# source view, checks external sources against pipeline/sources/external.json and, unless --offline, that each
# URL answers (HTTP 2xx/3xx). Prints findings and a final "RESULT: PASS|FAIL"; exit code 0/1. Stdlib only.
import argparse
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

from .search_index import (DATA_DIR, EXTERNAL, INDEX_NAME, NA_CONTROL, ROOT, VIEW_RE, external_sources, fmt,
                           load_json, null_figures)

TIMEOUT_S = 20
USER_AGENT = "chiqaq-verify-search"


def fetch_status(url):
    """HTTP status of a GET (redirects followed). 0 when the host cannot be reached."""
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT_S) as resp:
            return resp.status
    except urllib.error.HTTPError as exc:
        return exc.code
    except (urllib.error.URLError, OSError, ValueError):
        return 0


def same(a, b):
    return a == b


def source_values(entry_view, seg, data_dir, corpus, qu, kh):
    """The (status, reason, p, p_bh) the index must carry, read from the view named by the entry."""
    if entry_view == "corpus.json":
        low = corpus["lowest_p"]
        if (low["id"], low["kh"], low["segmentation"]) != (qu, kh, seg):
            return None
        return low["status"], None, low["p"], low["p_bh"]
    path = Path(data_dir) / entry_view
    if not path.is_file():
        return None
    view = load_json(path)
    p, p_bh = null_figures(view)
    return view["status"], view["reason"], p, p_bh


def check_local_url(url, data_dir, root):
    """Relative URLs: data/* must exist under the data folder, others under the repository root."""
    rel, _, frag = url.partition("#")
    base = Path(data_dir) if rel.startswith("data/") else Path(root)
    target = base / (rel[len("data/"):] if rel.startswith("data/") else rel)
    if not target.is_file():
        return f"file not found: {rel}"
    if frag == "errata" and "\n## Errata" not in target.read_text(encoding="utf-8"):
        return "heading '## Errata' not found"
    return None


def verify(data_dir=DATA_DIR, external=EXTERNAL, online=False, root=ROOT, status_of=None):
    """Return the list of problems (empty means PASS)."""
    status_of = status_of or fetch_status
    problems = []
    try:
        index = load_json(Path(data_dir) / INDEX_NAME)
        corpus = load_json(Path(data_dir) / "corpus.json")
        sources = {s["id"]: s for s in external_sources(external)}
    except (OSError, ValueError, KeyError) as exc:
        return [f"inputs: cannot read ({exc})"]
    entries = index.get("entries")
    if not isinstance(entries, list) or not entries:
        return ["index: no entries"]
    seen = set()
    urls = set()

    def bad(entry, field, msg):
        problems.append(f"{entry.get('id', '?')}: {field}: {msg}")

    for e in entries:
        try:
            for key in ("fuente", "url", "consultado", "type", "id"):
                if not e.get(key):
                    bad(e, key, "missing")
            fu = e.get("fuente")
            if fu and not (isinstance(fu, dict) and fu.get("en") and fu.get("es")):
                bad(e, "fuente", "must be bilingual text with en and es")
            seen.add((e.get("type"), e.get("id")))
            kind = e.get("type")
            if kind == "khipu":
                check_khipu(e, data_dir, corpus, bad)
            elif kind == "finding":
                check_finding(e, corpus, bad)
            elif kind == "source":
                src = sources.get(e["id"])
                if src is None:
                    bad(e, "license", "source not declared with a reusable license in external.json")
                else:
                    for k, ek in (("license", "license"), ("license_url", "license_url"), ("url", "url")):
                        if e.get(k) != src[ek]:
                            bad(e, k, f"index has {e.get(k)!r}, external.json has {src[ek]!r}")
                urls.add(e.get("license_url"))
            else:
                bad(e, "type", f"unknown type {kind!r}")
            urls.add(e.get("url"))
            for c in e.get("contrast", []):
                check_contrast(e, c, sources, bad)
                urls.add(c.get("url"))
        except (KeyError, TypeError, AttributeError) as exc:
            bad(e if isinstance(e, dict) else {}, "structure", f"malformed entry ({exc!r})")
    # completeness: every published view and every declared source has an entry
    for path in sorted(Path(data_dir).glob("*.json")):
        m = VIEW_RE.match(path.name)
        if m:
            eid = m.group(1) if m.group(2) is None else f"{m.group(1)}-{m.group(2)}"
            if ("khipu", eid) not in seen:
                problems.append(f"{eid}: entry: missing for published view {path.name}")
    low = corpus.get("lowest_p")
    if low and ("khipu", f"{low['id']}-{low['kh']}" if low["kh"] else low["id"]) not in seen:
        problems.append(f"{low['id']}: entry: lowest-p record of corpus.json is not indexed")
    for sid in sources:
        if ("source", sid) not in seen:
            problems.append(f"{sid}: entry: declared source is not indexed")
    # URLs
    for url in sorted(u for u in urls if u):
        if url.startswith("https://") or url.startswith("http://"):
            if online:
                code = status_of(url)
                if not 200 <= code < 400:
                    problems.append(f"url: {url}: HTTP {code or 'unreachable'}")
        else:
            msg = check_local_url(url, data_dir, root)
            if msg:
                problems.append(f"url: {url}: {msg}")
    return problems


def check_khipu(e, data_dir, corpus, bad):
    if e["id"] != (e["qu"] if e["kh"] is None else f"{e['qu']}-{e['kh']}"):
        bad(e, "id", "does not match qu/kh")
    for seg, rec in e["segmentations"].items():
        got = source_values(rec["view"], seg, data_dir, corpus, e["qu"], e["kh"])
        if got is None:
            bad(e, f"{seg}.view", f"source {rec['view']} not found or does not describe this record")
            continue
        for name, want, have in zip(("status", "reason", "p", "p_bh"), got, (rec["status"], rec["reason"], rec["p"], rec["p_bh"])):
            if not same(want, have):
                bad(e, f"{seg}.{name}", f"index has {have!r}, view has {want!r}")
    for c in e["contrast"]:
        if c["kind"] == "null":
            rec = e["segmentations"].get(c["segmentation"])
            if rec is None:
                bad(e, "contrast", f"null item for absent segmentation {c['segmentation']}")


def check_finding(e, corpus, bad):
    s = corpus["segmentations"][e["segmentation"]]
    pairs = [("records", corpus["records"], e["records"]), ("p_global", s["p_global"], e["p_global"]),
             ("survivors_bh", s["survivors_bh"], e["survivors_bh"]),
             ("reasons", s["not_evaluable_reasons"], e["reasons"])]
    pairs += [(f"counts.{k}", s[k], e["counts"][k]) for k in ("compatible", "not_compatible", "not_evaluable")]
    for name, want, have in pairs:
        if not same(want, have):
            bad(e, name, f"index has {have!r}, corpus.json has {want!r}")


def check_contrast(e, c, sources, bad):
    if c["kind"] == "null":
        seg = c["segmentation"]
        rec = e.get("segmentations", {}).get(seg)
        if rec is not None:
            for k in ("p", "p_bh"):
                if c["figures"][k] != rec[k]:
                    bad(e, f"contrast.{seg}.{k}", f"item has {c['figures'][k]!r}, record has {rec[k]!r}")
        f = c["figures"]
        for lang in ("en", "es"):
            name = "English" if lang == "en" else "Spanish"
            text = c["text"][lang]
            if re.search(r"[0-9],[0-9]", text):
                bad(e, f"contrast.{seg}.text", f"{name} text must use the decimal point")
            if e.get("control"):
                if fmt(f["p"]) not in text or NA_CONTROL[lang] not in text:
                    bad(e, f"contrast.{seg}.text", f"{name} text must show p and say BH does not apply to the control")
            elif fmt(f["p"]) not in text or fmt(f["p_bh"]) not in text:
                bad(e, f"contrast.{seg}.text", f"{name} text does not show the figures")
    elif c["kind"] == "external":
        src = sources.get(c.get("source_id"))
        if src is None:
            bad(e, "contrast.external", f"source {c.get('source_id')!r} has no declared license")
        elif c["url"] != src["url"]:
            bad(e, "contrast.external.url", f"item has {c['url']!r}, external.json has {src['url']!r}")


def main(argv=None):
    ap = argparse.ArgumentParser(prog="python -m pipeline.verify_search", description="Verify the search index.")
    ap.add_argument("--offline", action="store_true", help="check figures and local files only; no network")
    ap.add_argument("--data", type=Path, default=DATA_DIR)
    ap.add_argument("--external", type=Path, default=EXTERNAL)
    args = ap.parse_args(argv)
    problems = verify(args.data, args.external, online=not args.offline)
    for p in problems:
        print(f"FAIL  {p}")
    print(f"mode: {'offline' if args.offline else 'online'}; problems: {len(problems)}")
    print(f"RESULT: {'FAIL' if problems else 'PASS'}")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
