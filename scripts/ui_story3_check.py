#!/usr/bin/env python3
# ui_story3_check.py: fixed verifier of storytelling scene 3 ("Resuelve": the sealed rule and the result) of the explorer.
# Playwright (Python) drives the page in ES and EN at 375 and 1440 px; it ends with "RESULT: PASS" or "RESULT: FAIL" (exit 1).
# Usage: python scripts/ui_story3_check.py --url http://localhost:4325/ [--browser chromium|firefox|webkit]
# It is not edited to make a criterion pass: a failing criterion is fixed in the page.
#
# Page contract read by this script (scene 3):
#   section#scene-3[data-scene="3"]   - third scene; panels .story-panel--play (the baskets) and .story-panel--meaning
#   .story-path > li                  - while scene 3 is in view, its 3rd item is aria-current="step"; badge "Paso 3 de 5"
#   [data-basket="compatible|not|ne"] - the three basket cards; their big number = the count from data/corpus.json (S1)
#   [data-story3-level="1|2"]         - levels (aria-pressed); level 2 shows [data-reason] items (4) for the 150
#   .story-src-i                      - source "i" buttons (aria-expanded) that open a note with a link
#   [data-story-seal]                 - the sealed-rule card: short commit hash, date, link to the preregistration
#   .story-reading                    - the approved reading, verbatim
#   window.__chiqaqStage3             - read-only probe: {filled: [compatible, not, ne], labelPx, done, fall}
#                                       fall = drawn progress (0..1) of the cords falling from scene 2 into the baskets;
#                                       labelPx = null when the canvas draws no text
# Round 2 (29-nov): the check waits for fonts and re-scrolls before measuring (layout settles); the fall from scene 2 must
# be drawn over a real stretch of scroll (>= 4 of 24 samples strictly between 0 and 1, canvas >= 50 % on screen) and
# land with the whole canvas inside the viewport.
#   button[data-story-data]           - "Ver datos" toggle in scene 3; .story-next - the way on
# Words: sentences (>= 3 words) hidden in .sr-only count when their container is on screen.
# Hardened 29-nov after the independent validation: nothing fills while scene 3 is off screen (probe at load says
# done:false and filled 0); the fill grows only while its canvas is at least half on screen; the seal shows the commit
# that sealed the rule (3149a4d, from `git log -- PREREGISTRO.md`) and the date as 27-nov-2026 / 27 Nov 2026.
# Round 2 B (29-nov, ui/story-scenes34), F14-F18:
#   button[data-basket]               - the three basket cards are buttons (aria-pressed, one at a time)
#   [data-basket-info]                - the line shown under the pressed basket (what it holds); for "ne" the [data-reason] items
#   button[data-basket-jump]          - jumps to the benchmark table of scene 4 filtered by that status:
#                                       [data-bench-table] visible, button[data-bench-filter=<status>] aria-pressed, every
#                                       tr[data-bench-row] has data-status=<status>, [data-bench-count] says the index count
#   Words of F17 follow the brief: only tokens with letters count, measured with a basket pressed.
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from urllib.parse import urljoin

from playwright.sync_api import sync_playwright

SHOTS = Path(r"C:\Users\Unknown Booty\Documents\Projects\Claude\ui-shots\story\escena3")
LOCALES = {"es": "es-PE", "en": "en-US"}
BREAKPOINTS = [(375, 812), (1440, 900)]
SCENE = "section#scene-3"
STEP_RE = {"es": re.compile(r"Paso\s*3\s*de\s*5", re.I), "en": re.compile(r"Step\s*3\s*of\s*5", re.I)}
SEAL = "3149a4d"
DATE_RE = {"es": re.compile(r"27-nov-2026", re.I), "en": re.compile(r"27 Nov 2026", re.I)}
READING = {
    "es": "Con esta regla, tal como se preregistró, no hay evidencia de la firma en el corpus",
    "en": "With this rule, as preregistered, there is no evidence of the signature in the corpus",
}
ALLOWED_HOSTS = ("fonts.googleapis.com", "fonts.gstatic.com")
MAX_WORDS = 90
STATUS_OF = {"compatible": "compatible", "not": "not_compatible", "ne": "not_evaluable"}
JUMP_CASE = {("es", 375): "not", ("es", 1440): "ne", ("en", 375): "compatible", ("en", 1440): "not"}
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


def to_scene(page):
    page.evaluate("document.fonts && document.fonts.ready")
    page.wait_for_timeout(300)
    for _ in range(2):
        page.evaluate("document.querySelector('section#scene-3')?.scrollIntoView({block: 'start'})")
        page.wait_for_timeout(1200)
    page.wait_for_timeout(1300)


def load(page, url, lang):
    page.goto(url, wait_until="load")
    btn = page.locator(f"button[lang='{lang}'], button[data-lang='{lang}']").first
    if btn.count() and page.evaluate("document.documentElement.lang").split("-")[0] != lang:
        btn.click()
    try:
        page.wait_for_selector(SCENE, state="attached", timeout=20000)
    except Exception:
        pass
    to_scene(page)


def probe(page):
    return page.evaluate("() => window.__chiqaqStage3 ? {filled: window.__chiqaqStage3.filled, labelPx: window.__chiqaqStage3.labelPx, done: window.__chiqaqStage3.done, fall: window.__chiqaqStage3.fall} : null")


def box(page, sel):
    loc = page.locator(sel).first
    return loc.bounding_box() if loc.count() and loc.is_visible() else None


def text(page, sel):
    loc = page.locator(sel).first
    return loc.inner_text(timeout=3000) if loc.count() else ""


def corpus(page, url):
    try:
        d = json.loads(page.request.get(urljoin(url, "data/corpus.json")).text())["segmentations"]["S1"]
        return d
    except Exception:  # noqa: BLE001
        return None


def words(page, sel):
    return page.evaluate("""(sel) => { const root = document.querySelector(sel); if (!root) return 9999;
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n = 0, node;
      while ((node = w.nextNode())) { const e = node.parentElement; if (!e) continue;
        if (e.closest('canvas,[hidden],[aria-hidden="true"]')) continue;
        const cs = getComputedStyle(e); const r = e.getBoundingClientRect();
        const srEl = e.closest('.sr-only, .visually-hidden');
        if (srEl) { const host = srEl.parentElement; const hr = host ? host.getBoundingClientRect() : {width: 0, height: 0};
          const hcs = host ? getComputedStyle(host) : null; const k = node.textContent.trim().split(/\\s+/).filter(Boolean).length;
          if (k >= 3 && hcs && hcs.display !== 'none' && hcs.visibility !== 'hidden' && hr.width > 0 && hr.height > 0) n += k;
          continue; }
        if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0 || r.width === 0 || r.height === 0) continue;
        n += node.textContent.split(/\\s+/).filter(Boolean).length; }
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


def letter_words(page, sel):
    """Like words(), but only tokens with a letter count (the brief's rule for the new, foldable content)."""
    return page.evaluate("""(sel) => { const root = document.querySelector(sel); if (!root) return 9999;
      const split = (s) => s.replace(/[\\u200b\\u200c\\u200d\\u2060\\ufeff]/g, ' ').split(/\\s+/).filter(x => /\\p{L}/u.test(x));
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n = 0, node;
      while ((node = w.nextNode())) { const e = node.parentElement; if (!e) continue;
        if (e.closest('canvas,[hidden],[aria-hidden="true"]')) continue;
        const cs = getComputedStyle(e); const r = e.getBoundingClientRect();
        const srEl = e.closest('.sr-only, .visually-hidden');
        if (srEl) { const k = split(node.textContent).length; if (k >= 3) n += k; continue; }
        if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0 || r.width === 0 || r.height === 0) continue;
        n += split(node.textContent).length; }
      return n; }""", sel)


def index_counts(page, url):
    try:
        es = json.loads(page.request.get(urljoin(url, "data/compare/index.json")).text())["entries"]
    except Exception:  # noqa: BLE001
        return None
    out = {"compatible": 0, "not_compatible": 0, "not_evaluable": 0}
    for e in es:
        if e["id"] != "QU1001":
            out[e["S1"]["status"]] += 1
    return out


def run_baskets(page, url, lang, w, tag, want, d):
    """F14-F17 - the baskets are buttons: each shows what it holds (and for 'ne' its reasons) and jumps to the table of scene 4."""
    page.evaluate("document.querySelector('section#scene-3')?.scrollIntoView({block: 'start'})")
    page.wait_for_timeout(500)
    btns = page.locator(f"{SCENE} button[data-basket]")
    sizes = [btns.nth(i).bounding_box() for i in range(btns.count())]
    check(f"{tag} F14 the three baskets are buttons, none pressed, >= 44 px",
          btns.count() == 3 and all(btns.nth(i).get_attribute("aria-pressed") == "false" for i in range(3))
          and all(b and b["width"] >= 44 and b["height"] >= 44 for b in sizes), f"n={btns.count()}")
    if btns.count() != 3:
        return
    lines, most = {}, 0
    for k in ("compatible", "not", "ne"):
        b = page.locator(f"{SCENE} button[data-basket='{k}']").first
        b.focus()
        page.keyboard.press("Enter")
        page.wait_for_timeout(350)
        pressed = [btns.nth(i).get_attribute("data-basket") for i in range(3) if btns.nth(i).get_attribute("aria-pressed") == "true"]
        info = page.locator(f"{SCENE} [data-basket-info]").first
        line = info.inner_text().strip() if info.count() and info.is_visible() else ""
        lines[k] = line
        jump = page.locator(f"{SCENE} button[data-basket-jump]").first
        jb = jump.bounding_box() if jump.count() and jump.is_visible() else None
        check(f"{tag} F15 basket {k} (keyboard) is the only one pressed and shows its line with a jump >= 44 px",
              pressed == [k] and bool(line) and bool(jb) and jb["height"] >= 44 and jb["width"] >= 44, f"pressed={pressed} line={line[:60]}")
        if k == "ne":
            reasons = page.locator(f"{SCENE} [data-reason]")
            vals = [num(reasons.nth(i).inner_text()) for i in range(reasons.count()) if reasons.nth(i).is_visible()]
            rs = sorted((d or {}).get("not_evaluable_reasons", {}).values(), reverse=True)
            check(f"{tag} F15 basket ne shows its 4 reasons with the counts of corpus.json",
                  sorted(vals, reverse=True) == rs and sum(vals) == want["ne"], f"{vals} vs {rs}")
        most = max(most, letter_words(page, SCENE))
    check(f"{tag} F15 each basket says something different", len(set(lines.values())) == 3, str(lines)[:120])
    check(f"{tag} F17 words with letters in scene 3 <= {MAX_WORDS} with a basket open", most <= MAX_WORDS, f"words={most}")
    check(f"{tag} F17 no text below 16 px and targets >= 44 px with a basket open",
          small_text(page, SCENE) == [] and small_targets(page, SCENE) == [], str(small_text(page, SCENE) + small_targets(page, SCENE)))
    b = page.locator(f"{SCENE} button[data-basket='ne']").first
    b.click()
    page.wait_for_timeout(300)
    info = page.locator(f"{SCENE} [data-basket-info]").first
    check(f"{tag} F15 pressing the open basket again closes it",
          b.get_attribute("aria-pressed") == "false" and not (info.count() and info.is_visible()))

    # F16 - the jump: scene 4's table, filtered by that status, with the count of index.json
    k = JUMP_CASE.get((lang, w), "not")
    status = STATUS_OF[k]
    counts = index_counts(page, url) or {}
    page.locator(f"{SCENE} button[data-basket='{k}']").first.click()
    page.wait_for_timeout(300)
    jump = page.locator(f"{SCENE} button[data-basket-jump]").first
    if not jump.count():
        check(f"{tag} F16 basket {k} has a jump to the table", False)
        return
    jump.click()
    page.wait_for_timeout(2500)
    tb = page.locator("section#scene-4 [data-bench-table]").first
    vis = tb.count() > 0 and tb.is_visible()
    top = page.evaluate("() => { const t = document.querySelector('section#scene-4 [data-bench-table]'); if (!t) return null; return t.getBoundingClientRect().top; }")
    flt = page.locator(f"section#scene-4 button[data-bench-filter='{status}']").first
    rows = page.locator("section#scene-4 tr[data-bench-row]")
    sts = [rows.nth(i).get_attribute("data-status") for i in range(rows.count()) if rows.nth(i).is_visible()]
    cnt = text(page, "section#scene-4 [data-bench-count]")
    n = counts.get(status)
    ok_rows = (len(sts) == min(10, n or 0)) and all(x == status for x in sts)
    empty = page.locator("section#scene-4 [data-bench-empty]").first
    ok_empty = n != 0 or (empty.count() > 0 and empty.is_visible())
    check(f"{tag} F16 basket {k} jumps to scene 4's table filtered by {status} ({n} in index.json)",
          vis and top is not None and -10 <= top <= page.viewport_size["height"] - 60 and flt.count() > 0
          and flt.get_attribute("aria-pressed") == "true" and ok_rows and ok_empty and n is not None and str(n) in cnt,
          f"visible={vis} top={top} rows={len(sts)} statuses={sorted(set(sts))} count='{cnt}'")


def run_data(browser, url, lang, w, h, tag, want, d):
    """F18 - "Ver datos": off by default (only the image), on shows the totals and the reasons of corpus.json, off hides them."""
    page = new_page(browser, lang, w, h)
    load(page, url, lang)

    def vis():
        return page.evaluate("""() => [...document.querySelectorAll('section#scene-3 [data-story-sum]')].filter(e => {
          const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.closest('[hidden]'); }).map(e => e.textContent)""")
    off0 = vis()
    tg = page.locator(f"{SCENE} button[data-story-data]").first
    tg.click()
    page.wait_for_timeout(300)
    on = vis()
    nums = sorted(-1 if num(x) is None else num(x) for x in on)
    rs = list((d or {}).get("not_evaluable_reasons", {}).values())
    wanted = sorted([want["compatible"], want["not"], want["ne"], *rs])
    tg.click()
    page.wait_for_timeout(300)
    off1 = vis()
    check(f"{tag} F18 'Ver datos' off shows no data, on shows the 3 totals and 4 reasons of corpus.json, off hides them again",
          off0 == [] and nums == wanted and off1 == [] and tg.get_attribute("aria-pressed") == "false", f"on={nums} want={wanted}")
    page.context.close()


def num(s):
    m = re.search(r"\d+", s.replace(".", "").replace(",", ""))
    return int(m.group()) if m else None


def run_case(browser, url, lang, w, h, tag):
    logs, reqs = [], []
    page = new_page(browser, lang, w, h, logs=logs, reqs=reqs)
    load(page, url, lang)
    order = page.evaluate("() => [...document.querySelectorAll('section[data-scene]')].map(s => s.id)")
    check(f"{tag} F1 scene-3 is the third scene", order[:3] == ["scene-1", "scene-2", "scene-3"], str(order[:4]))
    play, mean = box(page, f"{SCENE} .story-panel--play"), box(page, f"{SCENE} .story-panel--meaning")
    check(f"{tag} F1 two panels visible", bool(play and mean))
    if play and mean and w >= 1024:
        check(f"{tag} F1 panels side by side", abs(play["y"] - mean["y"]) < 40 and play["x"] < mean["x"])

    cur = page.evaluate("() => [...document.querySelectorAll('.story-path > li')].findIndex(e => e.getAttribute('aria-current') === 'step')")
    check(f"{tag} F2 rail marks step 3 while scene 3 is in view", cur == 2, f"index={cur}")
    badge = page.evaluate("() => document.querySelector('[data-story-orient]')?.textContent || ''")
    check(f"{tag} F2 orientation says step 3 of 5", bool(STEP_RE[lang].search(badge)))

    d = corpus(page, url)
    want = {"compatible": d and d["compatible"], "not": d and d["not_compatible"], "ne": d and d["not_evaluable"]}
    for k, v in want.items():
        got = num(text(page, f"{SCENE} [data-basket='{k}']"))
        check(f"{tag} F3 basket {k} shows {v} from corpus.json", v is not None and got == v, f"got={got}")
    p = probe(page)
    check(f"{tag} F3 the baskets finish filled with the same counts", bool(p) and p.get("done") is True
          and p.get("filled") == [want["compatible"], want["not"], want["ne"]], str(p))

    lv2 = page.locator(f"{SCENE} [data-story3-level='2']").first
    if lv2.count():
        lv2.click()
        page.wait_for_timeout(600)
        reasons = page.locator(f"{SCENE} [data-reason]")
        vals = [num(reasons.nth(i).inner_text()) for i in range(reasons.count()) if reasons.nth(i).is_visible()]
        rs = sorted((d or {}).get("not_evaluable_reasons", {}).values(), reverse=True)
        check(f"{tag} F4 level 2 lists the 4 reasons with the counts of corpus.json",
              lv2.get_attribute("aria-pressed") == "true" and sorted(vals, reverse=True) == rs and sum(vals) == want["ne"],
              f"{vals} vs {rs}")
        page.locator(f"{SCENE} [data-story3-level='1']").first.click()
        page.wait_for_timeout(300)
    else:
        check(f"{tag} F4 level 2 button exists", False)

    srcs = page.locator(f"{SCENE} .story-src-i")
    check(f"{tag} F5 a source 'i' on each basket and on the seal (>= 4)", srcs.count() >= 4, f"n={srcs.count()}")
    if srcs.count():
        b = srcs.first
        bb = b.bounding_box()
        b.click()
        page.wait_for_timeout(300)
        link = page.locator(f"{SCENE} a[href*='corpus.json']").first
        check(f"{tag} F5 'i' >= 44 px opens a note linking corpus.json",
              bool(bb) and bb["width"] >= 44 and bb["height"] >= 44 and b.get_attribute("aria-expanded") == "true"
              and link.count() > 0 and link.is_visible())
        b.click()

    seal = text(page, f"{SCENE} [data-story-seal]")
    hx = re.search(r"\b[0-9a-f]{7,40}\b", seal)
    ch2 = page.evaluate("() => (document.querySelector('#ch2')?.textContent || '')")
    full = re.search(r"\b[0-9a-f]{40}\b", ch2)
    same = (not full) or (hx and full.group().startswith(hx.group()[:7]))
    check(f"{tag} F6 seal card shows the preregistration commit (same as the sealed record) and a link",
          bool(hx) and bool(same) and page.locator(f"{SCENE} [data-story-seal] a[href*='PREREGISTRO']").count() > 0,
          f"hash={hx and hx.group()}")
    check(f"{tag} F6 the seal is commit {SEAL}, dated as in the approved mockup",
          bool(hx) and hx.group().startswith(SEAL) and bool(DATE_RE[lang].search(seal)), seal[:80])
    rd = text(page, f"{SCENE} .story-reading")
    check(f"{tag} F7 the approved reading, verbatim", READING[lang] in rd.replace("\n", " "), rd[:90])

    tg = page.locator(f"{SCENE} button[data-story-data]").first
    check(f"{tag} F8 'Ver datos' toggle in scene 3, off by default", tg.count() > 0 and tg.get_attribute("aria-pressed") == "false")
    nb = box(page, f"{SCENE} .story-next")
    check(f"{tag} F8 'next' button >= 44 px", bool(nb) and nb["height"] >= 44)

    n = words(page, SCENE)
    check(f"{tag} F9 words in scene 3 <= {MAX_WORDS}", n <= MAX_WORDS, f"words={n}")
    lp = (p or {}).get("labelPx")
    check(f"{tag} F9 canvas labels >= 14 px (or no canvas text)", lp is None or (isinstance(lp, (int, float)) and lp >= 14),
          f"labelPx={lp}")
    check(f"{tag} F9 no text below 16 px (14 mono)", small_text(page, SCENE) == [], str(small_text(page, SCENE)))
    check(f"{tag} F9 targets >= 44 px", small_targets(page, SCENE) == [], str(small_targets(page, SCENE)))
    sw = page.evaluate("document.documentElement.scrollWidth")
    check(f"{tag} F9 no horizontal scroll", sw <= w, f"scrollWidth={sw}")
    ext = sorted({re.sub(r"^https?://([^/]+).*", r"\1", u) for u in reqs if u.startswith("http")
                  and not any(hh in u for hh in ALLOWED_HOSTS) and "localhost" not in u and "pages.dev" not in u})
    check(f"{tag} F9 no external requests", ext == [], str(ext))
    SHOTS.mkdir(parents=True, exist_ok=True)
    mark = len(logs)
    page.screenshot(path=str(SHOTS / f"{tag}.png"))
    errs = logs[:mark] + [m for m in logs[mark:] if "Refused to apply a stylesheet" not in m]
    check(f"{tag} F9 console errors = 0", errs == [], "; ".join(errs[:3]))
    mark = len(logs)
    run_baskets(page, url, lang, w, tag, want, d)
    errs = [m for m in logs[mark:] if "Refused to apply a stylesheet" not in m]
    check(f"{tag} F16 console errors after the baskets = 0", errs == [], "; ".join(errs[:3]))
    page.context.close()
    run_data(browser, url, lang, w, h, tag, want, d)


def run_fill(browser, url):
    """F12 - nothing fills off screen, and the fill grows only while the baskets' canvas is at least half on screen."""
    for w, h in ((1440, 900), (375, 812)):
        page = new_page(browser, "es", w, h)
        page.goto(url, wait_until="load")
        page.wait_for_timeout(2500)
        p0 = probe(page)
        check(f"F12-{w} at load (scene 3 off screen) the baskets are empty and not done",
              bool(p0) and p0.get("done") is False and sum(p0.get("filled") or [1]) == 0, str(p0))
        top2 = page.evaluate("document.querySelector('section#scene-2')?.getBoundingClientRect().top + scrollY")
        top3 = page.evaluate("document.querySelector('section#scene-3')?.getBoundingClientRect().top + scrollY")
        if top2 is None or top3 is None:
            check(f"F12-{w} scenes 2 and 3 exist", False)
            page.context.close()
            continue
        last, grew_off, grew_on = 0, 0, 0
        for i in range(0, 21):
            page.evaluate(f"scrollTo(0, {top2 + (top3 - top2) * i / 20})")
            page.wait_for_timeout(350)
            pr = probe(page) or {}
            tot = sum(pr.get("filled") or [0])
            on = page.evaluate("""() => { const c = document.querySelector('section#scene-3 canvas'); if (!c) return false;
              const r = c.getBoundingClientRect(); const v = Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
              return r.height > 0 && v / r.height >= 0.5; }""")
            if tot > last:
                if on:
                    grew_on += 1
                else:
                    grew_off += 1
            last = max(last, tot)
        page.wait_for_timeout(4000)
        pr = probe(page) or {}
        check(f"F12-{w} the baskets fill only while their canvas is on screen, and finish",
              grew_off == 0 and grew_on > 0 and pr.get("done") is True, f"grew_on={grew_on} grew_off={grew_off} end={pr}")
        page.context.close()


def run_fall(browser, url):
    """F13 - the cords visibly fall from scene 2 into the baskets over a real stretch of scroll and land on screen."""
    for w, h in ((1440, 900), (375, 812)):
        page = new_page(browser, "es", w, h)
        page.goto(url, wait_until="load")
        page.evaluate("document.fonts && document.fonts.ready")
        page.wait_for_timeout(1500)
        top2 = page.evaluate("document.querySelector('section#scene-2')?.getBoundingClientRect().top + scrollY")
        top3 = page.evaluate("document.querySelector('section#scene-3')?.getBoundingClientRect().top + scrollY")
        if top2 is None or top3 is None:
            check(f"F13-{w} scenes 2 and 3 exist", False)
            page.context.close()
            continue
        mid, landed_inside = 0, None
        for i in range(0, 25):
            page.evaluate(f"scrollTo(0, {top2 + (top3 - top2) * i / 24})")
            page.wait_for_timeout(300)
            pr = probe(page) or {}
            f = pr.get("fall")
            geo = page.evaluate("""() => { const c = document.querySelector('section#scene-3 canvas'); if (!c) return null;
              const r = c.getBoundingClientRect(); const v = Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
              return {on: r.height > 0 && v / r.height >= 0.5, inside: r.top >= 0 && r.bottom <= innerHeight - 8}; }""")
            if isinstance(f, (int, float)) and 0 < f < 1 and geo and geo["on"]:
                mid += 1
            if isinstance(f, (int, float)) and f >= 1 and landed_inside is None and geo:
                landed_inside = geo["inside"]
        check(f"F13-{w} the fall from scene 2 is drawn over a stretch of scroll and lands with the canvas inside the screen",
              mid >= 4 and landed_inside is True, f"mid-samples={mid} landed_inside={landed_inside}")
        page.context.close()


def run_extra(browser, url):
    page = new_page(browser, "es", 1440, 900, dark=True)
    load(page, url, "es")
    lum = page.evaluate("""() => { const c = getComputedStyle(document.body).backgroundColor.match(/[0-9.]+/g).map(Number);
      return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255; }""")
    check("dark F10 scene 3 legible on a dark page", lum < 0.35 and bool(box(page, SCENE)) and small_text(page, SCENE) == [], f"lum={lum:.2f}")
    page.context.close()
    page = new_page(browser, "es", 1440, 900, reduced=True)
    page.goto(url, wait_until="load")
    page.wait_for_timeout(800)
    page.evaluate("document.querySelector('section#scene-3')?.scrollIntoView({block: 'start'})")
    page.wait_for_timeout(400)
    p = probe(page)
    anims = page.evaluate(f"() => document.getAnimations().filter(a => a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest('{SCENE}') && a.playState === 'running').length")
    check("reduced F11 baskets full at once, nothing animates", bool(p) and p.get("done") is True and anims == 0, f"{p} anims={anims}")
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
        run_fill(browser, url)
        run_fall(browser, url)
        run_extra(browser, url)
        browser.close()
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} checks passed")
    print("RESULT: PASS" if not failed else "RESULT: FAIL")
    return 0 if not failed else 1


if __name__ == "__main__":
    sys.exit(main())
