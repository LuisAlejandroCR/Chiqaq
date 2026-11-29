#!/usr/bin/env python3
# ui_story4_check.py: fixed verifier of storytelling scene 4 ("Compara": chance and the benchmark, one switch) of the explorer.
# Playwright (Python) drives the page in ES and EN at 375 and 1440 px; it ends with "RESULT: PASS" or "RESULT: FAIL" (exit 1).
# Usage: python scripts/ui_story4_check.py --url http://localhost:4327/ [--browser chromium|firefox|webkit]
# It is not edited to make a criterion pass: a failing criterion is fixed in the page.
#
# Page contract read by this script (scene 4):
#   section#scene-4[data-scene="4"]   - fourth scene; panels .story-panel--play (khipu) and .story-panel--meaning (histogram)
#   .story-path > li                  - while scene 4 is in view, its 4th item is aria-current="step"; badge "Paso 4 de 5"
#   button[data-story4-mode="chance|bench"] - the switch (aria-pressed): the model against chance / your khipu against the 455
#   button.story-shuffle              - "Barajar 1000 veces" (mode chance)
#   input[data-story4-pick] + button[data-story4-go] - choose a khipu by id (mode bench)
#   [data-story4-level="1|2|3"]       - levels: 1 where it lands, 2 the ranking [data-rank-row] (5), 3 part by part [data-part] (4)
#   .story-src-i                      - source "i" buttons (aria-expanded) that open a note with a link
#   [data-story-colab]                - the small "validate it in Colab" chip
#   window.__chiqaqStage4             - read-only probe of what is drawn:
#       {mode, shown, bins: [20 counts per 0.05 of score], marker, chosen, band: [lo, hi], labelPx, done}
#       mode chance: shown = shuffles dropped so far, bins = QU1001 S2 null bins as dropped, marker = real QU1001 score
#       mode bench: bins = histogram of the S2 score of the 455 evaluable khipus, marker = model score, chosen = {id, score},
#                   band = 5 %-95 % of the chosen khipu's own 1000 shuffles
# 29-nov: the benchmark population excludes QU1001 (the model is the reference line, not a corpus khipu: 455 dots); the
# check jumps to the scene and confirms it is in view before measuring.
# Words: sentences (>= 3 words) hidden in .sr-only count when their container is on screen; zero-width characters count as
# word breaks.
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from urllib.parse import urljoin

from playwright.sync_api import sync_playwright

SHOTS = Path(r"C:\Users\Unknown Booty\Documents\Projects\Claude\ui-shots\story\escena4")
LOCALES = {"es": "es-PE", "en": "en-US"}
BREAKPOINTS = [(375, 812), (1440, 900)]
SCENE = "section#scene-4"
STEP_RE = {"es": re.compile(r"Paso\s*4\s*de\s*5", re.I), "en": re.compile(r"Step\s*4\s*of\s*5", re.I)}
NOT_FINDING = {"es": re.compile(r"no es un hallazgo", re.I), "en": re.compile(r"not a finding", re.I)}
ALLOWED_HOSTS = ("fonts.googleapis.com", "fonts.gstatic.com")
MAX_WORDS = 90
DATA: dict = {}
results: list[tuple[str, bool, str]] = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(f"{'PASS' if ok else 'FAIL'}  {name}" + (f"  ({detail})" if detail else ""), flush=True)


def new_page(browser, lang, w, h, *, reduced=False, dark=False, logs=None, reqs=None):
    ctx = browser.new_context(locale=LOCALES[lang], viewport={"width": w, "height": h},
                              reduced_motion="reduce" if reduced else "no-preference",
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
    # Jump (not smooth-scroll) to the scene, then confirm it is really in view: the page's own smooth scrolling is not
    # what this check measures, and a smooth scroll can stop midway in WebKit.
    for _ in range(4):
        page.evaluate("""() => { const s = document.querySelector('section#scene-4'); if (!s) return;
          window.scrollTo({top: s.getBoundingClientRect().top + scrollY, behavior: 'instant'}); }""")
        page.wait_for_timeout(700)
        top = page.evaluate("() => document.querySelector('section#scene-4')?.getBoundingClientRect().top")
        if top is not None and abs(top) < 40:
            break
    page.wait_for_timeout(1100)


def probe(page):
    return page.evaluate("""() => { const s = window.__chiqaqStage4; if (!s) return null;
      return {mode: s.mode, shown: s.shown, bins: s.bins, marker: s.marker, chosen: s.chosen, band: s.band,
              labelPx: s.labelPx, done: s.done}; }""")


def box(page, sel):
    loc = page.locator(sel).first
    return loc.bounding_box() if loc.count() and loc.is_visible() else None


def text(page, sel):
    loc = page.locator(sel).first
    return loc.inner_text(timeout=3000) if loc.count() else ""


def fetch_data(page, url):
    """Everything this check compares against comes from the published JSON, computed here."""
    g = lambda path: json.loads(page.request.get(urljoin(url, path)).text())  # noqa: E731
    idx = g("data/compare/index.json")["entries"]
    # QU1001 is the model (the control), not one of the corpus khipus: it is the reference line, never a dot.
    ev = [e for e in idx if e["id"] != "QU1001" and e["S2"]["status"] != "not_evaluable" and e["S2"].get("observed") is not None]
    bins = [0] * 20
    for e in ev:
        bins[min(19, int(e["S2"]["observed"] * 20))] += 1
    model = g("data/compare/QU1001.json")["S2"]
    top = sorted(ev, key=lambda e: e["S2"]["p"])[:5]
    chosen = g("data/compare/QU0504-KH0519.json")
    cb = chosen["S2"]["null"]["bins"]
    tot, acc, lo, hi = sum(cb), 0, None, None
    for i, n in enumerate(cb):
        acc += n
        if lo is None and acc >= 0.05 * tot:
            lo = i / len(cb)
        if hi is None and acc >= 0.95 * tot:
            hi = (i + 1) / len(cb)
    DATA.update(n_eval=len(ev), bins=bins, model_obs=model["null"]["observed"], model_p=model["null"]["p"],
                model_bins=model["null"]["bins"], top=[f"{e['id']}-{e['kh']}" for e in top],
                ge_model=sum(1 for e in ev if e["S2"]["observed"] >= model["null"]["observed"]),
                chosen_obs=chosen["S2"]["null"]["observed"], chosen_p=chosen["S2"]["null"]["p"], band=(lo, hi),
                model_score=model["score"], chosen_score=chosen["S2"]["score"])


def fmt(x, lang, nd=2):
    s = f"{x:.{nd}f}"
    return s.replace(".", ",") if lang == "es" else s


def words(page, sel):
    return page.evaluate("""(sel) => { const root = document.querySelector(sel); if (!root) return 9999;
      const split = (s) => s.replace(/[\\u200b\\u200c\\u200d\\u2060\\ufeff]/g, ' ').split(/\\s+/).filter(Boolean);
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n = 0, node;
      while ((node = w.nextNode())) { const e = node.parentElement; if (!e) continue;
        if (e.closest('canvas,[hidden],[aria-hidden="true"]')) continue;
        const cs = getComputedStyle(e); const r = e.getBoundingClientRect();
        const srEl = e.closest('.sr-only, .visually-hidden');
        if (srEl) { const host = srEl.parentElement; const hr = host ? host.getBoundingClientRect() : {width: 0, height: 0};
          const hcs = host ? getComputedStyle(host) : null; const k = split(node.textContent).length;
          if (k >= 3 && hcs && hcs.display !== 'none' && hcs.visibility !== 'hidden' && hr.width > 0 && hr.height > 0) n += k;
          continue; }
        if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0 || r.width === 0 || r.height === 0) continue;
        n += split(node.textContent).length; }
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
      return [...root.querySelectorAll('button, a[href], [role=button], input, select')].filter(e => {
        const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
        return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && (r.width < 44 || r.height < 44); })
        .map(e => `${(e.textContent || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 20)}`).slice(0, 6); }""", sel)


def overlaps(page, sel):
    return page.evaluate("""(sel) => { const els = [...document.querySelector(sel)?.querySelectorAll('button, a[href], input') || []]
        .filter(e => { const cs = getComputedStyle(e); const r = e.getBoundingClientRect(); return cs.visibility !== 'hidden' && r.width > 0; });
      const bad = []; for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
        if (els[i].contains(els[j]) || els[j].contains(els[i])) continue;
        const a = els[i].getBoundingClientRect(), b = els[j].getBoundingClientRect();
        const inside = (p, q) => p.left <= q.left && p.right >= q.right && p.top <= q.top && p.bottom >= q.bottom;
        if (inside(a, b) || inside(b, a)) continue;
        const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (ox > 4 && oy > 4) bad.push((els[i].textContent || '').trim().slice(0, 12) + '|' + (els[j].textContent || '').trim().slice(0, 12)); }
      return bad.slice(0, 4); }""", sel)


def run_case(browser, url, lang, w, h, tag):
    logs, reqs = [], []
    page = new_page(browser, lang, w, h, logs=logs, reqs=reqs)
    load(page, url, lang)
    if not DATA:
        fetch_data(page, url)
    order = page.evaluate("() => [...document.querySelectorAll('section[data-scene]')].map(s => s.id)")
    check(f"{tag} G1 scene-4 is the fourth scene", order[:4] == ["scene-1", "scene-2", "scene-3", "scene-4"], str(order[:5]))
    play, mean = box(page, f"{SCENE} .story-panel--play"), box(page, f"{SCENE} .story-panel--meaning")
    check(f"{tag} G1 two panels visible", bool(play and mean))
    cur = page.evaluate("() => [...document.querySelectorAll('.story-path > li')].findIndex(e => e.getAttribute('aria-current') === 'step')")
    check(f"{tag} G2 rail marks step 4", cur == 3, f"index={cur}")
    check(f"{tag} G2 orientation says step 4 of 5",
          bool(STEP_RE[lang].search(page.evaluate("() => document.querySelector('[data-story-orient]')?.textContent || ''"))))

    # G3 - mode chance: shuffle 1000 times, the beads are the published null of QU1001, the red knot is the real score.
    mc = page.locator(f"{SCENE} button[data-story4-mode='chance']").first
    mb = page.locator(f"{SCENE} button[data-story4-mode='bench']").first
    check(f"{tag} G3 switch with two modes, chance pressed first", mc.count() > 0 and mb.count() > 0
          and mc.get_attribute("aria-pressed") == "true")
    sh = page.locator(f"{SCENE} button.story-shuffle").first
    if sh.count() and sh.is_visible():
        sh.click()
        page.wait_for_timeout(5500)
        p = probe(page) or {}
        check(f"{tag} G3 1000 shuffles dropped, bins = QU1001 null of the data",
              p.get("shown") == 1000 and p.get("done") is True and p.get("bins") == DATA["model_bins"], f"shown={p.get('shown')}")
        check(f"{tag} G3 the red knot sits at the real score", p.get("marker") is not None and abs(p["marker"] - DATA["model_obs"]) < 1e-3,
              f"marker={p.get('marker')}")
        st = text(page, SCENE)
        check(f"{tag} G3 p of the real khipu shown with the language's decimal mark",
              fmt(DATA["model_p"], lang) in st or fmt(DATA["model_p"], lang, 4) in st, fmt(DATA["model_p"], lang))
    else:
        check(f"{tag} G3 shuffle button visible", False)

    # G4 - mode bench: the same axis turns into the 455, the model line, the chosen khipu and its own chance band.
    if mb.count():
        mb.click()
        page.wait_for_timeout(1500)
        p = probe(page) or {}
        check(f"{tag} G4 bench bins = the S2 scores of the {DATA['n_eval']} evaluable khipus",
              p.get("mode") == "bench" and p.get("bins") == DATA["bins"] and sum(p.get("bins") or []) == DATA["n_eval"])
        ch = p.get("chosen") or {}
        band = p.get("band") or [None, None]
        check(f"{tag} G4 model line, chosen QU0504-KH0519 and its band from its own shuffles",
              p.get("marker") is not None and abs(p["marker"] - DATA["model_obs"]) < 1e-3 and "QU0504" in str(ch.get("id"))
              and abs((ch.get("score") or 0) - DATA["chosen_obs"]) < 1e-3
              and band[0] is not None and abs(band[0] - DATA["band"][0]) < 1e-6 and abs(band[1] - DATA["band"][1]) < 1e-6,
              f"marker={p.get('marker')} chosen={ch} band={band} want={DATA['band']}")
        st = text(page, SCENE)
        check(f"{tag} G4 '{DATA['ge_model']} at or above the model' and 'not a finding'",
              str(DATA["ge_model"]) in st and bool(NOT_FINDING[lang].search(st)))
        pick = page.locator(f"{SCENE} input[data-story4-pick]").first
        go = page.locator(f"{SCENE} button[data-story4-go]").first
        if pick.count() and go.count():
            pick.fill("QU0110")
            go.click()
            page.wait_for_timeout(1200)
            ch2 = (probe(page) or {}).get("chosen") or {}
            check(f"{tag} G4 choosing another khipu moves the red point", "QU0110" in str(ch2.get("id")), str(ch2))
            pick.fill("QU0504")
            go.click()
            page.wait_for_timeout(800)
        else:
            check(f"{tag} G4 pick input and button exist", False)
        # G5 - levels
        l2 = page.locator(f"{SCENE} [data-story4-level='2']").first
        if l2.count():
            l2.click()
            page.wait_for_timeout(600)
            rows = page.locator(f"{SCENE} [data-rank-row]")
            ids = [re.search(r"QU\d{4}-KH\d{4}", rows.nth(i).inner_text()).group() for i in range(rows.count())
                   if re.search(r"QU\d{4}-KH\d{4}", rows.nth(i).inner_text())]
            bh = all(fmt(1.0, lang, 1) in rows.nth(i).inner_text() for i in range(rows.count()))
            check(f"{tag} G5 ranking = 5 lowest p from the data, all 1.0 after BH", ids == DATA["top"] and bh, f"{ids} vs {DATA['top']}")
        else:
            check(f"{tag} G5 level 2 exists", False)
        l3 = page.locator(f"{SCENE} [data-story4-level='3']").first
        if l3.count():
            l3.click()
            page.wait_for_timeout(600)
            parts = page.locator(f"{SCENE} [data-part]")
            okp = parts.count() == 4
            for i in range(parts.count()):
                k = parts.nth(i).get_attribute("data-part")
                t = parts.nth(i).inner_text()
                for sc in (DATA["chosen_score"], DATA["model_score"]):
                    v = sc.get(k)
                    okp = okp and ((v is None and re.search(r"no aplica|not applicable", t, re.I)) or (v is not None and fmt(v, lang) in t))
            check(f"{tag} G5 part by part: 4 components of the chosen khipu and the model, 'not applicable' when null", bool(okp))
            page.locator(f"{SCENE} [data-story4-level='1']").first.click()
            page.wait_for_timeout(300)
        else:
            check(f"{tag} G5 level 3 exists", False)

    # G6 - sources, Colab chip, the way on.
    srcs = page.locator(f"{SCENE} .story-src-i")
    oks = []
    for i in range(srcs.count()):
        b = srcs.nth(i)
        if not b.is_visible():
            continue
        b.click()
        page.wait_for_timeout(200)
        oks.append(b.get_attribute("aria-expanded") == "true" and page.locator(f"{SCENE} a[href]:visible").count() > 0)
        b.click()
        page.wait_for_timeout(120)
    check(f"{tag} G6 source 'i' buttons (>= 2) each open a linked note", len(oks) >= 2 and all(oks), str(oks))
    colab = box(page, f"{SCENE} [data-story-colab]")
    check(f"{tag} G6 Colab chip visible, >= 44 px", bool(colab) and colab["height"] >= 44)
    ca = page.locator(f"{SCENE} a[data-story-colab]").first
    href = ca.get_attribute("href") if ca.count() else None
    check(f"{tag} G6b Colab chip opens the public notebook in a new tab",
          href == "https://colab.research.google.com/github/LuisAlejandroCR/Chiqaq/blob/main/notebooks/validacion.ipynb" and ca.get_attribute("target") == "_blank", f"href={href}")
    off = page.locator(f"{SCENE}").first.inner_text()
    check(f"{tag} G6c no 'available when the repository is public' text", "sea público" not in off and "is public" not in off)
    nb = box(page, f"{SCENE} .story-next")
    check(f"{tag} G6 'next' button >= 44 px", bool(nb) and nb["height"] >= 44)

    # G7 - minimal, legible, clean.
    n = words(page, SCENE)
    check(f"{tag} G7 words in scene 4 <= {MAX_WORDS}", n <= MAX_WORDS, f"words={n}")
    lp = (probe(page) or {}).get("labelPx")
    check(f"{tag} G7 histogram labels >= 14 px", isinstance(lp, (int, float)) and lp >= 14, f"labelPx={lp}")
    check(f"{tag} G7 no text below 16 px (14 mono)", small_text(page, SCENE) == [], str(small_text(page, SCENE)))
    check(f"{tag} G7 targets >= 44 px", small_targets(page, SCENE) == [], str(small_targets(page, SCENE)))
    check(f"{tag} G7 no two controls overlap", overlaps(page, SCENE) == [], str(overlaps(page, SCENE)))
    sw = page.evaluate("document.documentElement.scrollWidth")
    check(f"{tag} G7 no horizontal scroll", sw <= w, f"scrollWidth={sw}")
    ext = sorted({re.sub(r"^https?://([^/]+).*", r"\1", u) for u in reqs if u.startswith("http")
                  and not any(hh in u for hh in ALLOWED_HOSTS) and "localhost" not in u and "pages.dev" not in u})
    check(f"{tag} G7 no external requests", ext == [], str(ext))
    SHOTS.mkdir(parents=True, exist_ok=True)
    mark = len(logs)
    page.screenshot(path=str(SHOTS / f"{tag}.png"))
    errs = logs[:mark] + [m for m in logs[mark:] if "Refused to apply a stylesheet" not in m]
    check(f"{tag} G7 console errors = 0", errs == [], "; ".join(errs[:3]))
    page.context.close()


def run_extra(browser, url):
    page = new_page(browser, "es", 1440, 900, dark=True)
    load(page, url, "es")
    lum = page.evaluate("""() => { const c = getComputedStyle(document.body).backgroundColor.match(/[0-9.]+/g).map(Number);
      return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255; }""")
    check("dark G8 scene 4 legible on a dark page", lum < 0.35 and bool(box(page, SCENE)) and small_text(page, SCENE) == [], f"lum={lum:.2f}")
    page.context.close()
    page = new_page(browser, "es", 1440, 900, reduced=True)
    load(page, url, "es")
    sh = page.locator(f"{SCENE} button.story-shuffle").first
    if sh.count():
        sh.click()
        page.wait_for_timeout(500)
    p = probe(page) or {}
    anims = page.evaluate(f"() => document.getAnimations().filter(a => a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest('{SCENE}') && a.playState === 'running').length")
    check("reduced G9 the 1000 shuffles land at once, nothing animates", p.get("shown") == 1000 and p.get("done") is True and anims == 0,
          f"shown={p.get('shown')} anims={anims}")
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
        run_extra(browser, url)
        browser.close()
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} checks passed")
    print("RESULT: PASS" if not failed else "RESULT: FAIL")
    return 0 if not failed else 1


if __name__ == "__main__":
    sys.exit(main())
