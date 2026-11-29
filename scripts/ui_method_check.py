#!/usr/bin/env python3
# ui_method_check.py: fixed verifier of criteria U8 (how it was made + the mathematics), U10 (3D digitization, public domain)
# and U11 (closing) of the UI/UX redesign, against a URL. Playwright (Python) in ES and EN at 375 and 1440 px.
# Usage: python scripts/ui_method_check.py --url http://localhost:4305 [--browser chromium|firefox|webkit]
# It ends with "RESULT: PASS" or "RESULT: FAIL" (exit 1). It is not edited to make a criterion pass.
from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
import urllib.request
from pathlib import Path
from urllib.parse import urljoin, urlparse

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
SHOTS = Path(r"C:\Users\Unknown Booty\Documents\Projects\Claude\ui-shots\uiux\method")
LOCALES = {"es": "es-PE", "en": "en-US"}
BREAKPOINTS = [(375, 812), (1440, 900)]
SECTIONS = ("method", "digitize", "closing")
DOT_DECIMAL = re.compile(r"(?<![A-Za-z\d.\-:/])\d+\.\d+(?![\w.])")
COMMA_DECIMAL = re.compile(r"(?<![\d,])\d,\d{1,3}(?![\d,])")
ALLOWED_HOSTS = {"fonts.googleapis.com", "fonts.gstatic.com"}
UA = {"User-Agent": "Mozilla/5.0 (verifier)"}
DOIS = ["10.1177/25152459231213802", "10.1097/EDE.0b013e3181d61eeb"]

results: list[tuple[str, bool, str]] = []


def check(name: str, ok: bool, detail: str = "") -> None:
    results.append((name, bool(ok), detail))
    print(f"{'PASS' if ok else 'FAIL'}  {name}" + (f"  ({detail})" if detail else ""), flush=True)


def norm(s: str) -> str:
    return re.sub(r"\s+", " ", s.replace("\u00a0", " ")).strip()


def http(url: str, method: str = "GET") -> tuple[int, bytes]:
    req = urllib.request.Request(url, headers=UA, method=method)
    try:
        with urllib.request.urlopen(req, timeout=25) as r:
            return r.status, r.read() if method == "GET" else b""
    except urllib.error.HTTPError as e:  # type: ignore[attr-defined]
        return e.code, b""
    except Exception:
        return 0, b""


def luminance(rgb):
    def ch(v):
        v /= 255
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4

    r, g, b = (ch(v) for v in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(a, b):
    la, lb = luminance(a), luminance(b)
    return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)


def close_ctx(ctx) -> None:
    # Firefox sometimes fails to remove a context (a harness quirk after the page work is done); that is not a criterion
    try:
        ctx.close()
    except Exception:
        pass


def new_page(browser, lang, w, h, *, theme="light", logs=None, requests=None):
    ctx = browser.new_context(
        viewport={"width": w, "height": h},
        locale=LOCALES[lang],
        color_scheme="dark" if theme == "dark" else "light",
    )
    page = ctx.new_page()
    if logs is not None:
        page.on("console", lambda m: logs.append(f"{m.type}: {m.text}") if m.type in ("error", "warning") else None)
        page.on("pageerror", lambda e: logs.append(f"pageerror: {e}"))
    if requests is not None:
        page.on("request", lambda r: requests.append(r.url))
    return ctx, page


def load(page, url):
    page.goto(url, wait_until="load")
    page.wait_for_selector("#hc", timeout=25000)
    page.wait_for_timeout(1000)


def text_of(page, sel):
    return norm(page.evaluate("s => document.querySelector(s)?.textContent ?? ''", sel))


def dec(lang, s):
    return s.replace(".", ",") if lang == "es" else s


def read_json(url):
    code, body = http(url)
    return json.loads(body) if code == 200 else None


SCAN = """() => {
  const out = { small: [], tiny: [], low: [], overflow: false, wide: [] };
  const parse = (s) => { const m = s.match(/rgba?\\(([^)]+)\\)/); if (!m) return null; const p = m[1].split(/[,\\s/]+/).map(Number); return { c: p.slice(0, 3), a: p.length > 3 ? p[3] : 1 }; };
  const bgOf = (e) => { while (e) { const p = parse(getComputedStyle(e).backgroundColor); if (p && p.a > 0.95) return p.c; e = e.parentElement; } return null; };
  for (const id of ['method', 'digitize', 'closing']) {
    const sec = document.getElementById(id);
    sec.querySelectorAll('details').forEach((d) => { d.open = true; });
    const w = document.createTreeWalker(sec, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      if (!n.textContent.trim()) continue;
      const e = n.parentElement;
      const cs = getComputedStyle(e);
      if (cs.visibility === 'hidden' || cs.display === 'none') continue;
      const r = e.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const size = parseFloat(cs.fontSize);
      const mono = /mono|consolas|courier/i.test(cs.fontFamily.split(',')[0]);
      if (size < (mono ? 14 : 16) - 0.01) out.small.push(id + ':' + e.className + ':' + size + ':' + n.textContent.trim().slice(0, 30));
      const fg = parse(cs.color), bg = bgOf(e);
      if (fg && bg) out.low.push({ where: id + ':' + e.tagName + '.' + e.className, fg: fg.c, bg });
    }
    sec.querySelectorAll('a, summary, button').forEach((c) => {
      const r = c.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return;
      if (r.height < 43.5 || r.width < 43.5) out.tiny.push(id + ':' + c.tagName + ':' + (c.textContent || '').trim().slice(0, 24) + ':' + Math.round(r.width) + 'x' + Math.round(r.height));
    });
    sec.querySelectorAll('*').forEach((c) => {
      const r = c.getBoundingClientRect();
      if (r.width > 0 && r.right > innerWidth + 0.5) out.wide.push(id + ':' + c.tagName + '.' + c.className + ':' + Math.round(r.right));
    });
  }
  // measured AFTER every <details> of the three sections is open: a table inside a closed one must not hide an overflow
  out.overflow = document.documentElement.scrollWidth > innerWidth;
  out.scrollWidth = document.documentElement.scrollWidth;
  return out;
}"""


def scan(page, tag):
    data = page.evaluate(SCAN)
    check(f"{tag} no horizontal scroll with every details open", not data["overflow"] and not data["wide"],
          f"scrollWidth={data['scrollWidth']} wide={data['wide'][:3]}")
    check(f"{tag} text >= 16 px (mono >= 14)", not data["small"], str(data["small"][:4]))
    check(f"{tag} links, summaries and buttons >= 44x44", not data["tiny"], str(data["tiny"][:4]))
    bad = [x["where"] for x in data["low"] if contrast(x["fg"], x["bg"]) < 4.5]
    check(f"{tag} text contrast >= 4.5:1", not bad, str(sorted(set(bad))[:4]))


def shot(page, sec_id, path):
    """Screenshot of a section after scrolling through it, so the reveal animations have run (a blind capture comes out empty)."""
    SHOTS.mkdir(parents=True, exist_ok=True)
    page.evaluate("id => document.getElementById(id).scrollIntoView()", sec_id)
    height = page.evaluate("id => document.getElementById(id).offsetHeight", sec_id)
    for _ in range(max(1, height // 500 + 1)):
        page.mouse.wheel(0, 500)
        page.wait_for_timeout(150)
    page.evaluate("id => document.getElementById(id).scrollIntoView()", sec_id)
    page.wait_for_timeout(700)
    page.locator(f"#{sec_id}").screenshot(path=str(path))


def anchors_of(base, cache: dict[str, set[str]], href: str) -> tuple[bool, str]:
    url = urljoin(base, href)
    page_url, _, frag = url.partition("#")
    if page_url not in cache:
        code, body = http(page_url)
        cache[page_url] = set(re.findall(r'id="([^"]+)"', body.decode("utf-8", "replace"))) if code == 200 else set()
    return (frag in cache[page_url]) if frag else bool(cache[page_url]), url


# ---------------------------------------------------------------- U15 (notebook links in #method)
def colab_check(page, tag, lang):
    src = (ROOT / "web/src/colab.ts").read_text(encoding="utf-8")
    enabled = re.search(r"COLAB_ENABLED\s*=\s*(true|false)", src).group(1) == "true"
    colab_url = re.search(r"COLAB_URL\s*=\s*'([^']+)'", src).group(1)
    ipynb_url = re.search(r"IPYNB_URL\s*=\s*'([^']+)'", src).group(1)
    label = "Correr la validación en Colab" if lang == "es" else "Run the validation in Colab"
    note = "disponible cuando el repositorio sea público" if lang == "es" else "available once the repository is public"
    sentence = "la web muestra los hallazgos; el notebook, la parte técnica ejecutable" if lang == "es" else "the web shows the findings; the notebook is the executable technical part"
    sec = norm(page.evaluate("document.getElementById('method').textContent"))
    links = page.evaluate("[...document.querySelectorAll('#method a[href]')].map(a => ({h: a.getAttribute('href'), rel: a.rel}))")
    nb = [l for l in links if "colab.research" in l["h"] or l["h"].endswith(".ipynb")]
    check(f"{tag} U15 label and one-line role of the notebook", label in sec and sentence in sec.lower())
    if enabled:
        ok = any(l["h"] == colab_url and "noopener" in l["rel"] for l in nb) and any(l["h"] == ipynb_url for l in nb)
        check(f"{tag} U15 enabled: links to COLAB_URL and IPYNB_URL with rel=noopener", ok)
    else:
        check(f"{tag} U15 disabled: plain text with the note and no href", not nb and note in sec, f"links={nb}")


# ---------------------------------------------------------------- U8
def u8(browser, url, corpus, qu):
    cache: dict[str, set[str]] = {}
    for lang in ("es", "en"):
        for w, h in BREAKPOINTS:
            tag = f"U8 {lang} {w}"
            logs, reqs = [], []
            ctx, page = new_page(browser, lang, w, h, logs=logs, requests=reqs)
            load(page, url)
            sec = norm(page.evaluate("document.getElementById('method').textContent"))
            check(f"{tag} section has h2#hm and a lede", bool(text_of(page, "#hm")) and bool(text_of(page, "#method .lede")))
            opened = page.evaluate("[...document.querySelectorAll('#method details')].filter(d => d.open).length")
            total = page.evaluate("document.querySelectorAll('#method details').length")
            check(f"{tag} details closed by default (>= 4 details)", opened == 0 and total >= 4, f"open={opened} total={total}")
            check(f"{tag} 'why it matters' layer present with data-extra", page.evaluate(
                "!!document.querySelector('#method [data-extra]')"
            ))
            pcs = ["10.7 %", "10.8 %", "6.1 %", "4.7–7.8 %", "10.2 %", "8.4–12.2 %", "1 %"]
            # "1 %" is also the tail of "6,1 %" and "10,1 %": it must stand alone, not preceded by a digit, a comma or a dot
            miss = [p for p in pcs if (re.search(r"(?<![\d,.])1 %", sec) is None if p == "1 %" else dec(lang, p) not in sec)]
            check(f"{tag} control figures in the language format", not miss, str(miss))
            cp = [("0.317 %", "Jeffreys"), ("0.494 %", "Clopper")]
            miss = [p for p, k in cp if dec(lang, p) not in sec or k not in sec]
            check(f"{tag} 0/605 bounds 0.317 (Jeffreys) and 0.494 (Clopper-Pearson)", not miss, str(miss))
            s1 = corpus["segmentations"]["S1"]
            compact = sec.replace(" ", "")
            check(f"{tag} corpus counts from corpus.json (compatible, survivors BH, p_global)",
                  f"{s1['compatible']}/{corpus['records']}" in compact and "BH" in sec
                  and dec(lang, f"{s1['p_global']:.1f}") in sec, f"{s1['compatible']}/{corpus['records']}")
            check(f"{tag} control QU1001 p about 0.30", re.search(dec(lang, r"0\.30"), sec) is not None and "QU1001" in sec)
            check(f"{tag} four score components with equal weights",
                  all(k in sec.lower() for k in (("suma", "estructura", "color", "redondeo") if lang == "es" else ("sum", "structure", "color", "round")))
                  and (("pesos iguales" in sec.lower()) if lang == "es" else ("equal weights" in sec.lower())))
            check(f"{tag} both DOIs cited", all(d in page.evaluate("document.getElementById('method').innerHTML") for d in DOIS))
            check(f"{tag} no synthetic khipus rationale (post hoc)", ("post hoc" in sec.lower()))
            # trace: >= 5 steps, each names a repo file that exists and a commit that exists
            steps = page.evaluate("[...document.querySelectorAll('#method ol.m-trace > li')].map(li => ({ t: li.textContent, codes: [...li.querySelectorAll('code')].map(c => c.textContent) }))")
            ok_steps = len(steps) >= 5
            bad = []
            for s in steps:
                files = [c for c in s["codes"] if "/" in c or c.endswith(".md") or c.endswith(".py")]
                commits = [c for c in s["codes"] if re.fullmatch(r"[0-9a-f]{7}", c)]
                if not files or not commits or not all((ROOT / f.split("#")[0]).exists() for f in files):
                    bad.append(s["t"][:40])
                    continue
                for c in commits:
                    if subprocess.run(["git", "cat-file", "-e", f"{c}^{{commit}}"], cwd=ROOT, capture_output=True).returncode != 0:
                        bad.append(f"commit {c}")
            check(f"{tag} trace: >= 5 steps with an existing file and commit", ok_steps and not bad, f"steps={len(steps)} bad={bad[:3]}")
            figs = page.evaluate(
                """() => [...document.querySelectorAll('#method [data-fig]')].map(f => {
                     const box = f.closest('tr, li, dd, p') || f.parentElement;
                     const a = f.closest('a') || (box && box.querySelector('a[href*="PREREGISTRO"], a[href*="doi.org"]'));
                     return { t: f.textContent, href: a ? a.getAttribute('href') : null };
                   })"""
            )
            check(f"{tag} every figure (data-fig, >= 9) has a PREREGISTRO or DOI link", len(figs) >= 9 and all(f["href"] for f in figs),
                  f"figs={len(figs)} missing={[f['t'] for f in figs if not f['href']][:3]}")
            if (lang, w) == ("es", 1440):
                hrefs = sorted(set(page.evaluate("[...document.querySelectorAll('#method a[href]')].map(a => a.getAttribute('href'))")))
                bad = []
                for hr in hrefs:
                    if hr.startswith("#"):
                        continue
                    if "PREREGISTRO" in hr:
                        ok, full = anchors_of(url.rstrip("/") + "/", cache, hr)
                        if not ok:
                            bad.append(hr)
                    elif hr.startswith("http"):
                        code, _ = http(hr, "GET") if "doi.org" in hr else (http(hr, "HEAD"))
                        if code not in (200, 301, 302, 303, 403):
                            bad.append(f"{hr}:{code}")
                check("U8 links resolve (PREREGISTRO anchors exist, DOIs 200/302/403)", not bad, str(bad[:4]))
            ext = [r for r in reqs if urlparse(r).scheme in ("http", "https") and urlparse(r).netloc != urlparse(url).netloc
                   and urlparse(r).hostname not in ALLOWED_HOSTS]
            check(f"{tag} no requests to external domains", not ext, str(ext[:3]))
            colab_check(page, tag, lang)
            check(f"{tag} console without errors", not logs, str(logs[:2]))
            if lang == "es":
                dots = DOT_DECIMAL.findall(sec)
                check(f"{tag} no dot decimals in Spanish", not dots, str(dots[:3]))
            else:
                commas = COMMA_DECIMAL.findall(sec)
                check(f"{tag} no comma decimals in English", not commas, str(commas[:3]))
            scan(page, tag)
            shot(page, "method", SHOTS / f"method-{lang}-{w}.png")
            close_ctx(ctx)


# ---------------------------------------------------------------- U10
def u10(browser, url, prio):
    # levels of priority: collections grouped by equal eig_bits (ties are one level), the census placeholder is not a collection
    real = [e for e in prio["estratos"] if not e["estrato"].startswith("Colección del censo")]
    levels: dict[float, list[dict]] = {}
    for e in real:
        levels.setdefault(e["eig_bits"], []).append(e)
    groups = [levels[k] for k in sorted(levels, reverse=True)][:5]
    absent = sorted((e["estrato"] for e in groups[0]), key=lambda s: s.casefold())
    for lang in ("es", "en"):
        for w, h in BREAKPOINTS:
            tag = f"U10 {lang} {w}"
            logs, reqs = [], []
            ctx, page = new_page(browser, lang, w, h, logs=logs, requests=reqs)
            load(page, url)
            sec = norm(page.evaluate("document.getElementById('digitize').textContent"))
            check(f"{tag} section has h2#hd and a lede", bool(text_of(page, "#hd")) and bool(text_of(page, "#digitize .lede")))
            check(f"{tag} 'why it matters' layer present with data-extra", page.evaluate("!!document.querySelector('#digitize [data-extra]')"))
            rows = page.evaluate(
                "[...document.querySelectorAll('#digitize table tbody tr')].map(tr => [...tr.children].map(c => c.textContent.trim()))"
            )
            ok = len(rows) == 5 and all(e["n_corpus"] == 0 for e in groups[0])
            for i, (r, g) in enumerate(zip(rows, groups)):
                e = g[0]
                cells = [norm(c) for c in r]
                head = cells[0]
                if i == 0:  # the aggregated tie of the absent collections: its size, not the names
                    ok = ok and re.search(rf"(?<!\d){len(g)}(?!\d)", head) is not None and ("empatad" in head if lang == "es" else "tied" in head)
                else:
                    ok = ok and all(x["estrato"] in head for x in g) and (len(g) == 1 or ("empatad" in head if lang == "es" else "tied" in head))
                ok = ok and str(e["n_corpus"]) in cells[1:]
                ok = ok and dec(lang, f"{e['eig_bits']:.4f}") in " | ".join(cells)
                ok = ok and dec(lang, f"{e['eig_relativo_al_global']:.1f}") in " | ".join(cells)
            check(f"{tag} table = first 5 levels of priority (ties grouped by eig_bits) of the JSON", ok, str(rows[:2]))
            listed = page.evaluate("[...document.querySelectorAll('#digitize .dg-absent li')].map(li => li.textContent.trim())")
            check(f"{tag} the tied absent collections are listed once, alphabetically, without the census placeholder",
                  sorted(listed) == sorted(absent) and len(listed) == len(absent)
                  and listed == page.evaluate("l => l.slice().sort((a, b) => a.localeCompare(b, 'en'))", listed)
                  and not any("censo" in x.lower() or "census" in x.lower() for x in listed), f"n={len(listed)}")
            check(f"{tag} the census placeholder is named apart, not in the table",
                  ("colecciones del censo aún sin lista pública" if lang == "es" else "census collections without a public list yet") in sec
                  and not any("Colección del censo" in " ".join(r) for r in rows))
            ratio = round(max(e["eig_relativo_al_global"] for e in prio["estratos"] if e["n_corpus"] == 0))
            check(f"{tag} 'absent collection is worth about {ratio} times a khipu of the global stratum'", re.search(rf"{ratio}\s*(veces|times)", sec) is not None)
            check(f"{tag} cost cited as personal communication at the event, 28-nov-2026",
                  ("comunicación personal en el evento, 28-nov-2026" in sec) if lang == "es" else ("personal communication at the event, 28 Nov 2026" in sec))
            check(f"{tag} states MIT code, OKR data license and Zenodo record",
                  "MIT" in sec and "OKR" in sec and "18025748" in page.evaluate("document.getElementById('digitize').innerHTML"))
            if (lang, w) == ("es", 1440):
                hrefs = sorted(set(page.evaluate("[...document.querySelectorAll('#digitize a[href]')].map(a => a.getAttribute('href'))")))
                need = {"PREREGISTRO": False, "prioridad_digitalizacion_out.json": False, "LICENSE": False}
                bad = []
                for hr in hrefs:
                    for k in need:
                        if k in hr:
                            need[k] = True
                    if hr.startswith("#"):
                        continue
                    if "PREREGISTRO" in hr:
                        ok2, _ = anchors_of(url.rstrip("/") + "/", {}, hr)
                        if not ok2:
                            bad.append(hr)
                    else:
                        code, _ = http(urljoin(url.rstrip("/") + "/", hr), "GET" if not hr.startswith("http") else "HEAD")
                        if code not in (200, 301, 302, 303, 403):
                            bad.append(f"{hr}:{code}")
                check("U10 links to PREREGISTRO, the JSON and LICENSE exist and respond", all(need.values()) and not bad, f"{need} {bad[:3]}")
                served = read_json(url.rstrip("/") + "/amendment-3/prioridad_digitalizacion_out.json")
                repo = json.loads((ROOT / "docs/amendment-3/prioridad_digitalizacion_out.json").read_text(encoding="utf-8"))
                check("U10 the served JSON equals the repository JSON", served == repo)
            ext = [r for r in reqs if urlparse(r).scheme in ("http", "https") and urlparse(r).netloc != urlparse(url).netloc
                   and urlparse(r).hostname not in ALLOWED_HOSTS]
            check(f"{tag} no requests to external domains", not ext, str(ext[:3]))
            check(f"{tag} console without errors", not logs, str(logs[:2]))
            if lang == "es":
                check(f"{tag} no dot decimals in Spanish", not DOT_DECIMAL.findall(sec), str(DOT_DECIMAL.findall(sec)[:3]))
            else:
                check(f"{tag} no comma decimals in English", not COMMA_DECIMAL.findall(sec), str(COMMA_DECIMAL.findall(sec)[:3]))
            scan(page, tag)
            shot(page, "digitize", SHOTS / f"digitize-{lang}-{w}.png")
            close_ctx(ctx)


# ---------------------------------------------------------------- U11
def u11(browser, url, corpus):
    lp = corpus["lowest_p"]
    cid = f"{lp['id']}-{lp['kh']}"
    for lang in ("es", "en"):
        for w, h in BREAKPOINTS:
            tag = f"U11 {lang} {w}"
            logs = []
            ctx, page = new_page(browser, lang, w, h, logs=logs)
            load(page, url)
            check(f"{tag} section has h2#hc", bool(text_of(page, "#hc")))
            check(f"{tag} 'why it matters' layer present with data-extra", page.evaluate("!!document.querySelector('#closing [data-extra]')"))
            line = text_of(page, "#closing .closest")
            p3 = dec(lang, f"{lp['p']:.3f}")
            pbh = dec(lang, f"{lp['p_bh']:.1f}")
            check(f"{tag} closest id and figures equal corpus.json lowest_p", cid in line and p3 in line and pbh in line and lp["segmentation"] in line, line[:140])
            m = re.search(r"no es evidencia|not evidence", line)
            check(f"{tag} 'not evidence' sits next to the id", bool(m) and abs(line.find(cid) - m.start()) < 200)
            items = page.evaluate("[...document.querySelectorAll('#hc-open ~ ul li, #closing .open-list li')].map(li => li.textContent)")
            kw = ("control negativo", "holdout", "digitaliz") if lang == "es" else ("negative control", "holdout", "digitiz")
            low = " ".join(items).lower()
            check(f"{tag} 'what is left to solve' has >= 3 items (control, holdout, digitize)", len(items) >= 3 and all(k in low for k in kw), f"n={len(items)}")
            check(f"{tag} heading #hc-open exists", bool(text_of(page, "#hc-open")))
            cta = page.evaluate("[...document.querySelectorAll('#closing .cta a')].map(a => ({ t: a.textContent.trim(), h: a.getAttribute('href'), ok: !!document.querySelector(a.getAttribute('href')) }))")
            check(f"{tag} call to action: explore, reproduce, digitize (3 links that land)", len(cta) == 3 and all(c["ok"] for c in cta), str(cta))
            check(f"{tag} console without errors", not logs, str(logs[:2]))
            scan(page, tag)
            # the call to action works with the keyboard
            page.evaluate("document.querySelector('#closing .cta a').focus()")
            page.keyboard.press("Enter")
            page.wait_for_timeout(500)
            check(f"{tag} Enter on the first call to action moves the hash", page.evaluate("location.hash") != "")
            shot(page, "closing", SHOTS / f"closing-{lang}-{w}.png")
            close_ctx(ctx)


def themes_and_motion(browser, url):
    """Dark theme contrast and reduced motion: the three sections still read and nothing scrolls sideways."""
    for lang in ("es", "en"):
        logs: list[str] = []
        ctx, page = new_page(browser, lang, 1440, 900, theme="dark", logs=logs)
        page.emulate_media(color_scheme="dark", reduced_motion="reduce")
        load(page, url)
        scan(page, f"dark {lang}")
        check(f"dark {lang} console without errors", not logs, str(logs[:2]))
        close_ctx(ctx)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", required=True)
    ap.add_argument("--browser", default="chromium", choices=["chromium", "firefox", "webkit"])
    args = ap.parse_args()
    url = args.url.rstrip("/")
    corpus = read_json(url + "/data/corpus.json")
    prio = json.loads((ROOT / "docs/amendment-3/prioridad_digitalizacion_out.json").read_text(encoding="utf-8"))
    qu = read_json(url + "/data/QU1001.S1.json")
    check("data: corpus.json and QU1001 view readable", bool(corpus) and bool(qu))
    if not corpus:
        print("RESULT: FAIL")
        return 1
    with sync_playwright() as pw:
        browser = getattr(pw, args.browser).launch()
        try:
            u8(browser, url, corpus, qu)
            u10(browser, url, prio)
            u11(browser, url, corpus)
            themes_and_motion(browser, url)
        finally:
            browser.close()
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)} passed, {len(failed)} failed")
    print("RESULT: PASS" if not failed else "RESULT: FAIL")
    return 0 if not failed else 1


if __name__ == "__main__":
    sys.exit(main())
