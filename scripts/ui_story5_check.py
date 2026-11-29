#!/usr/bin/env python3
# ui_story5_check.py: fixed verifier of storytelling scene 5 ("Avanza": what it means and how it was computed) of the explorer.
# Playwright (Python) drives the page in ES and EN at 375 and 1440 px; it ends with "RESULT: PASS" or "RESULT: FAIL" (exit 1).
# Usage: python scripts/ui_story5_check.py --url http://localhost:4329/ [--browser chromium|firefox|webkit]
# It is not edited to make a criterion pass: a failing criterion is fixed in the page.
#
# Page contract read by this script (scene 5):
#   section#scene-5[data-scene="5"]   - the last scene; panels .story-panel--play and .story-panel--meaning
#   .story-path > li                  - while scene 5 is in view, its 5th item is aria-current="step"; badge "Paso 5 de 5"
#   button[data-story5-mode="meaning|math"] - the switch (aria-pressed; "meaning" first)
#   mode meaning: .story-reading (the whole approved reading), [data-story-nearest] (closest khipu, not a finding),
#                 [data-todo] (4 open problems, each with a .story-src-i), [data-cta="explore|reproduce|digitize"]
#   mode math:    [data-pipeline] li (>= 5 steps, each with its record), [data-weight] (4 x 25 %), [data-finding] cards,
#                 [data-story-colab], details[data-story-glossary] (closed by default, >= 20 terms)
# Hardened 29-nov after the independent validation: the rail's orientation badge must be on screen (not only in the
# DOM) while scene 5 is in view, in both modes; each source "i" opens its own note (aria-controls) holding a link; each
# call to action reaches its destination; the 3D-cost item carries no figure; the device line says it is on its way.
# The check jumps to the scene and confirms it is in view before measuring (same as scene 4).
# 29-nov (old page retired): the digitization table is inside scene 5 ([data-story-digitize]).
# Word rule approved on 29-nov: only tokens with a letter count; zero-width characters are word breaks; none may appear.
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from urllib.parse import urljoin

from playwright.sync_api import sync_playwright

SHOTS = Path(r"C:\Users\Unknown Booty\Documents\Projects\Claude\ui-shots\story\escena5")
LOCALES = {"es": "es-PE", "en": "en-US"}
BREAKPOINTS = [(375, 812), (1440, 900)]
SCENE = "section#scene-5"
STEP_RE = {"es": re.compile(r"Paso\s*5\s*de\s*5", re.I), "en": re.compile(r"Step\s*5\s*of\s*5", re.I)}
READING = {
    "es": "Con esta regla, tal como se preregistró, no hay evidencia de la firma en el corpus; los controles muestran que la regla es demasiado permisiva para separar señal de azar.",
    "en": "With this rule, as preregistered, there is no evidence of the signature in the corpus; the controls show the rule is too permissive to separate signal from chance.",
}
NOT_FINDING = {"es": re.compile(r"no es un hallazgo", re.I), "en": re.compile(r"not a finding", re.I)}
SEAL = "3149a4d"
ALLOWED_HOSTS = ("fonts.googleapis.com", "fonts.gstatic.com")
MAX_WORDS = 90
DATA: dict = {}
results: list[tuple[str, bool, str]] = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(f"{'PASS' if ok else 'FAIL'}  {name}" + (f"  ({detail})" if detail else ""), flush=True)


def new_page(browser, lang, w, h, *, dark=False, logs=None, reqs=None):
    ctx = browser.new_context(locale=LOCALES[lang], viewport={"width": w, "height": h},
                              color_scheme="dark" if dark else "light")
    page = ctx.new_page()
    if logs is not None:
        page.on("console", lambda m: logs.append(f"console: {m.text}") if m.type == "error" else None)
        page.on("pageerror", lambda e: logs.append(f"pageerror: {e}"))
    if reqs is not None:
        page.on("request", lambda r: reqs.append(r.url))
    return page


def load(page, url, lang):
    page.goto(url, wait_until="load")
    btn = page.locator(f"button[lang='{lang}'], button[data-lang='{lang}']").first
    if btn.count() and page.evaluate("document.documentElement.lang").split("-")[0] != lang:
        btn.click()
    try:
        page.wait_for_selector(SCENE, state="attached", timeout=20000)
    except Exception:
        pass
    page.evaluate("document.fonts && document.fonts.ready")
    # Jump (not smooth-scroll) to the scene and confirm it is in view: a smooth scroll can stop midway in WebKit.
    for _ in range(4):
        page.evaluate("""() => { const s = document.querySelector('section#scene-5'); if (!s) return;
          window.scrollTo({top: s.getBoundingClientRect().top + scrollY, behavior: 'instant'}); }""")
        page.wait_for_timeout(700)
        top = page.evaluate("() => document.querySelector('section#scene-5')?.getBoundingClientRect().top")
        if top is not None and abs(top) < 40:
            break
    page.wait_for_timeout(900)


def box(page, sel):
    loc = page.locator(sel).first
    return loc.bounding_box() if loc.count() and loc.is_visible() else None


def text(page, sel):
    loc = page.locator(sel).first
    return loc.inner_text(timeout=3000) if loc.count() else ""


def fmt(x, lang, nd):
    s = f"{x:.{nd}f}"
    return s.replace(".", ",") if lang == "es" else s


def words(page, sel):
    return page.evaluate("""(sel) => { const root = document.querySelector(sel); if (!root) return 9999;
      const toks = (t) => t.replace(/[\\u200b\\u200c\\u200d\\u2060\\ufeff]/g, ' ').split(/\\s+/).filter(x => /\\p{L}/u.test(x));
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n = 0, node;
      while ((node = w.nextNode())) { const e = node.parentElement; if (!e) continue;
        if (e.closest('canvas,[hidden],[aria-hidden="true"],details:not([open]) > :not(summary)')) continue;
        const cs = getComputedStyle(e); const r = e.getBoundingClientRect();
        const srEl = e.closest('.sr-only, .visually-hidden');
        if (srEl) { const host = srEl.parentElement; const hr = host ? host.getBoundingClientRect() : {width: 0, height: 0};
          const hcs = host ? getComputedStyle(host) : null; const k = toks(node.textContent).length;
          if (k >= 3 && hcs && hcs.display !== 'none' && hcs.visibility !== 'hidden' && hr.width > 0 && hr.height > 0) n += k;
          continue; }
        if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0 || r.width === 0 || r.height === 0) continue;
        n += toks(node.textContent).length; }
      return n; }""", sel)


def small_text(page, sel):
    return page.evaluate("""(sel) => { const root = document.querySelector(sel); if (!root) return ['no scene'];
      const bad = []; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let node;
      while ((node = w.nextNode())) { const t = node.textContent.trim(); const e = node.parentElement; if (!t || !e) continue;
        if (e.closest('canvas,[hidden],.sr-only')) continue; const cs = getComputedStyle(e);
        if (cs.display === 'none' || cs.visibility === 'hidden' || e.getBoundingClientRect().width === 0) continue;
        const px = parseFloat(cs.fontSize); const mono = /mono|consolas|courier/i.test(cs.fontFamily);
        if (px < (mono ? 14 : 16) - 0.01) bad.push(`${t.slice(0, 24)}=${px}`); }
      return bad.slice(0, 6); }""", sel)


def small_targets(page, sel):
    return page.evaluate("""(sel) => { const root = document.querySelector(sel); if (!root) return ['no scene'];
      return [...root.querySelectorAll('button, a[href], [role=button], summary')].filter(e => {
        const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
        return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && (r.width < 44 || r.height < 44); })
        .map(e => `${(e.textContent || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 20)}`).slice(0, 6); }""", sel)


def overlaps(page, sel):
    return page.evaluate("""(sel) => { const els = [...document.querySelector(sel)?.querySelectorAll('button, a[href]') || []]
        .filter(e => { const cs = getComputedStyle(e); const r = e.getBoundingClientRect(); return cs.visibility !== 'hidden' && r.width > 0; });
      const bad = []; for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
        if (els[i].contains(els[j]) || els[j].contains(els[i])) continue;
        const a = els[i].getBoundingClientRect(), b = els[j].getBoundingClientRect();
        const inside = (p, q) => p.left <= q.left && p.right >= q.right && p.top <= q.top && p.bottom >= q.bottom;
        if (inside(a, b) || inside(b, a)) continue;
        const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (ox > 4 && oy > 4) bad.push((els[i].textContent || '').trim().slice(0, 12) + '|' + (els[j].textContent || '').trim().slice(0, 12)); }
      return bad.slice(0, 4); }""", sel)


def srcs_open(page):
    oks = []
    srcs = page.locator(f"{SCENE} .story-src-i")
    for i in range(srcs.count()):
        b = srcs.nth(i)
        if not b.is_visible():
            continue
        b.click()
        page.wait_for_timeout(200)
        own = page.evaluate("""(b) => { const id = b.getAttribute('aria-controls'); const n = id && document.getElementById(id);
          if (!n) return false; const r = n.getBoundingClientRect(); const a = n.querySelector('a[href]');
          return r.width > 0 && r.height > 0 && !!a && a.getBoundingClientRect().width > 0; }""", b.element_handle())
        oks.append(b.get_attribute("aria-expanded") == "true" and own)
        b.click()
        page.wait_for_timeout(120)
    return oks


def rail_on_screen(page):
    return page.evaluate("""() => { const o = document.querySelector('[data-story-orient]'); if (!o) return false;
      const b = o.querySelector('.story-badge, [data-story-badge], .rail-step') || o; const r = b.getBoundingClientRect();
      const hdr = document.querySelector('header'); const top = hdr ? hdr.getBoundingClientRect().bottom : 0;
      return r.height > 0 && r.top >= top - 1 && r.bottom <= innerHeight; }""")


def legible(page, tag, w, mode):
    n = words(page, SCENE)
    check(f"{tag} H7 [{mode}] words <= {MAX_WORDS} (only lettered tokens)", n <= MAX_WORDS, f"words={n}")
    check(f"{tag} H7 [{mode}] no text below 16 px (14 mono)", small_text(page, SCENE) == [], str(small_text(page, SCENE)))
    check(f"{tag} H7 [{mode}] targets >= 44 px", small_targets(page, SCENE) == [], str(small_targets(page, SCENE)))
    check(f"{tag} H7 [{mode}] no two controls overlap", overlaps(page, SCENE) == [], str(overlaps(page, SCENE)))


def run_case(browser, url, lang, w, h, tag):
    logs, reqs = [], []
    page = new_page(browser, lang, w, h, logs=logs, reqs=reqs)
    load(page, url, lang)
    if not DATA:
        DATA.update(json.loads(page.request.get(urljoin(url, "data/corpus.json")).text()))
    order = page.evaluate("() => [...document.querySelectorAll('section[data-scene]')].map(s => s.id)")
    check(f"{tag} H1 scene-5 is the last scene, after scenes 1-3", order[-1:] == ["scene-5"] and order[:3] == ["scene-1", "scene-2", "scene-3"], str(order))
    play, mean = box(page, f"{SCENE} .story-panel--play"), box(page, f"{SCENE} .story-panel--meaning")
    check(f"{tag} H1 two panels visible", bool(play and mean))
    cur = page.evaluate("() => [...document.querySelectorAll('.story-path > li')].findIndex(e => e.getAttribute('aria-current') === 'step')")
    check(f"{tag} H2 rail marks step 5", cur == 4, f"index={cur}")
    if w >= 1024:
        check(f"{tag} H2 the rail's step badge is on screen (below the header) with scene 5 in view", rail_on_screen(page))
    check(f"{tag} H2 orientation says step 5 of 5",
          bool(STEP_RE[lang].search(page.evaluate("() => document.querySelector('[data-story-orient]')?.textContent || ''"))))
    mm = page.locator(f"{SCENE} button[data-story5-mode='meaning']").first
    mt = page.locator(f"{SCENE} button[data-story5-mode='math']").first
    check(f"{tag} H3 switch with two modes, 'meaning' first", mm.count() > 0 and mt.count() > 0 and mm.get_attribute("aria-pressed") == "true")

    # H4 - meaning
    rd = re.sub(r"\s+", " ", text(page, f"{SCENE} .story-reading"))
    check(f"{tag} H4 the whole approved reading, verbatim", READING[lang] in rd, rd[:100])
    lp = DATA["lowest_p"]
    near = text(page, f"{SCENE} [data-story-nearest]")
    check(f"{tag} H4 closest khipu {lp['id']}-{lp['kh']} with p {fmt(lp['p'], lang, 3)} and {fmt(lp['p_bh'], lang, 1)} after BH, not a finding",
          f"{lp['id']}-{lp['kh']}" in near and fmt(lp["p"], lang, 3) in near and fmt(lp["p_bh"], lang, 1) in near
          and bool(NOT_FINDING[lang].search(near)), near[:120])
    todos = page.locator(f"{SCENE} [data-todo]")
    with_i = sum(1 for i in range(todos.count()) if todos.nth(i).locator(".story-src-i").count() > 0)
    tt = text(page, SCENE)
    check(f"{tag} H4 four open problems, each with its source 'i'", todos.count() == 4 and with_i == 4, f"n={todos.count()} i={with_i}")
    check(f"{tag} H4 the open problems carry the figures (6.1 / 10.2 % vs 1 %, 20 collections, p 0.30)",
          all(x in tt for x in (fmt(6.1, lang, 1), fmt(10.2, lang, 1), "20", fmt(0.30, lang, 2))), "")
    ctas = [box(page, f"{SCENE} [data-cta='{k}']") for k in ("explore", "reproduce", "digitize")]
    check(f"{tag} H4 three calls to action >= 44 px", all(b and b["height"] >= 44 for b in ctas))
    item3d = page.evaluate("""() => [...document.querySelectorAll('section#scene-5 [data-todo]')].map(e => e.innerText).find(t => /3D/.test(t)) || ''""")
    # the 3D cost is told without a figure: no time span or money amount next to it (the unsourced "3 khipus in a year")
    cost_fig = re.search(r"\d+\s*(khipus?\s+(en|in)|años?|years?|meses|months?|US\$|USD|soles|S/)", item3d, re.I)
    check(f"{tag} H4 the 3D cost is told without a figure", bool(item3d) and not cost_fig, item3d[:80])
    check(f"{tag} H4 the device is only 'on its way'", bool(re.search(r"en camino|on its way|coming", tt, re.I)))
    oks = srcs_open(page)
    check(f"{tag} H4 every source 'i' opens a linked note", len(oks) >= 4 and all(oks), str(oks))
    legible(page, tag, w, "meaning")

    # H5 - math
    if mt.count():
        mt.click()
        page.wait_for_timeout(700)
        steps = page.locator(f"{SCENE} [data-pipeline] li")
        st = text(page, f"{SCENE} [data-pipeline]")
        check(f"{tag} H5 pipeline >= 5 steps with their records (source hash, seal, seed, q, global p)",
              steps.count() >= 5 and DATA["source"].split("@")[-1] in st and SEAL in st and str(DATA["seed"]) in st
              and fmt(DATA["q"], lang, 2) in st and fmt(DATA["segmentations"]["S1"]["p_global"], lang, 1) in st, st[:160])
        ws = page.locator(f"{SCENE} [data-weight]")
        check(f"{tag} H5 four equal weights of 25 %", ws.count() == 4 and all("25" in ws.nth(i).inner_text() for i in range(ws.count())))
        fd = text(page, SCENE)
        check(f"{tag} H5 findings: 0 of {DATA['records']}, bounds 0.317 / 0.494 %, negative control vs 1 %",
              str(DATA["records"]) in fd and fmt(0.317, lang, 3) in fd and (fmt(0.494, lang, 3) in fd or fmt(0.49, lang, 2) in fd)
              and fmt(6.1, lang, 1) in fd and fmt(10.2, lang, 1) in fd, "")
        cb = box(page, f"{SCENE} [data-story-colab]")
        check(f"{tag} H5 Colab chip visible, >= 44 px", bool(cb) and cb["height"] >= 44)
        hrefs = page.locator(f"{SCENE} [data-story-colab] a").evaluate_all("as => as.map(a => a.href)")
        check(f"{tag} H5b Colab chip links the public notebook (Colab and .ipynb)",
              "https://colab.research.google.com/github/LuisAlejandroCR/Chiqaq/blob/main/notebooks/validacion.ipynb" in hrefs and any(h.endswith("/notebooks/validacion.ipynb") and "github.com" in h for h in hrefs), str(hrefs))
        cbt = page.locator(f"{SCENE} [data-story-colab]").first.inner_text()
        check(f"{tag} H5c no 'available when the repository is public' text", "sea público" not in cbt and "is public" not in cbt)
        gl = page.locator(f"{SCENE} details[data-story-glossary]").first
        if gl.count():
            closed = gl.get_attribute("open") is None
            gl.locator("summary").first.click()
            page.wait_for_timeout(400)
            terms = gl.locator("dt, li, [data-term]").count()
            check(f"{tag} H5 glossary A-Z closed by default, >= 20 terms when open", closed and terms >= 20, f"closed={closed} terms={terms}")
            gl.locator("summary").first.click()
            page.wait_for_timeout(200)
        else:
            check(f"{tag} H5 glossary exists in the math mode", False)
        legible(page, tag, w, "math")
        mm.click()
        page.wait_for_timeout(400)

    zw = page.evaluate("() => /[\\u200b\\u200c\\u200d\\u2060\\ufeff]/.test(document.querySelector('section#scene-5')?.textContent || '')")
    check(f"{tag} H7 no zero-width characters", not zw)
    sw = page.evaluate("document.documentElement.scrollWidth")
    check(f"{tag} H7 no horizontal scroll", sw <= w, f"scrollWidth={sw}")
    ext = sorted({re.sub(r"^https?://([^/]+).*", r"\1", u) for u in reqs if u.startswith("http")
                  and not any(hh in u for hh in ALLOWED_HOSTS) and "localhost" not in u and "pages.dev" not in u})
    check(f"{tag} H7 no external requests", ext == [], str(ext))
    SHOTS.mkdir(parents=True, exist_ok=True)
    mark = len(logs)
    page.screenshot(path=str(SHOTS / f"{tag}.png"))
    errs = logs[:mark] + [m for m in logs[mark:] if "Refused to apply a stylesheet" not in m]
    check(f"{tag} H7 console errors = 0", errs == [], "; ".join(errs[:3]))
    page.context.close()


def run_cta(browser, url):
    """H9 - every call to action lands on its destination (also in webkit at 375)."""
    for w, h in ((1440, 900), (375, 812)):
        for k in ("explore", "reproduce", "digitize"):
            page = new_page(browser, "es", w, h)
            load(page, url, "es")
            cta = page.locator(f"{SCENE} [data-cta='{k}']").first
            if not cta.count():
                check(f"H9-{w} CTA {k} exists", False)
                page.context.close()
                continue
            href = cta.get_attribute("href") or cta.get_attribute("data-target") or ""
            cta.click()
            page.wait_for_timeout(2200)
            target = href.split("#")[-1] if "#" in href else ""
            landed = page.evaluate("""(id) => { const t = id && document.getElementById(id); if (!t) return null;
              const r = t.getBoundingClientRect(); return r.top < innerHeight * 0.6 && r.bottom > 0; }""", target)
            check(f"H9-{w} CTA {k} reaches #{target}", landed is True, f"href={href} landed={landed}")
            if k == "digitize":
                # 29-nov: with the old page retired, the digitization priority table lives inside scene 5.
                inside = page.evaluate("""(id) => { const t = id && document.getElementById(id); if (!t || !t.closest('section#scene-5')) return 0;
                  const box = t.matches('[data-story-digitize]') ? t : t.querySelector('[data-story-digitize]');
                  return box ? box.querySelectorAll('tr, li').length : 0; }""", target)
                check(f"H9-{w} the digitization table opens inside scene 5 with its rows", inside >= 3, f"rows={inside}")
            page.context.close()


def run_dark(browser, url):
    page = new_page(browser, "es", 1440, 900, dark=True)
    load(page, url, "es")
    lum = page.evaluate("""() => { const c = getComputedStyle(document.body).backgroundColor.match(/[0-9.]+/g).map(Number);
      return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255; }""")
    check("dark H8 scene 5 legible on a dark page", lum < 0.35 and bool(box(page, SCENE)) and small_text(page, SCENE) == [], f"lum={lum:.2f}")
    page.context.close()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", required=True)
    ap.add_argument("--browser", default="chromium", choices=["chromium", "firefox", "webkit"])
    a = ap.parse_args()
    url = a.url if a.url.endswith("/") else a.url + "/"
    with sync_playwright() as pw:
        browser = getattr(pw, a.browser).launch()
        for lang in ("es", "en"):
            for w, h in BREAKPOINTS:
                run_case(browser, url, lang, w, h, f"{a.browser}-{lang}-{w}")
        run_cta(browser, url)
        run_dark(browser, url)
        browser.close()
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} checks passed")
    print("RESULT: PASS" if not failed else "RESULT: FAIL")
    return 0 if not failed else 1


if __name__ == "__main__":
    sys.exit(main())
