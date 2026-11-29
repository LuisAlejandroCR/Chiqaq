#!/usr/bin/env python3
# ui_story_check.py: fixed verifier of the storytelling scenes of the explorer; this version covers scene 1 ("Learn").
# Playwright (Python) drives the page in ES and EN at 375 and 1440 px; it ends with "RESULT: PASS" or "RESULT: FAIL" (exit 1).
# Usage: python scripts/ui_story_check.py --url http://localhost:4320/ [--browser chromium|firefox|webkit]
# It is not edited to make a criterion pass: a failing criterion is fixed in the page.
#
# Page contract read by this script (scene 1):
#   section#scene-1[data-scene="1"]  - the first scene, two panels: .story-panel--play and .story-panel--challenge
#   [data-story-orient]              - orientation pill at top-left; its button .story-i (>= 44 px, aria-expanded)
#   .story-guide (img + .story-bubble) - the guide; never hidden by any toggle
#   canvas[data-story-stage]         - the 3D khipu; level buttons [data-story-level="1|2|3"] with aria-pressed
#   window.__chiqaqStage             - read-only probe: {level, yaw, pitch, selected, cords(): [{order, lane, x, z, visible}]}
#   ol.story-steps > li (3)          - game steps, the current one aria-current="step"; button .story-go advances
#   [data-story-total="left|right"]  - running totals of the game
#   .story-path > li (5)             - challenge path, first aria-current="step"
#   a.story-results / button.story-results - "Ver resultados" / "See results", jumps to [data-story-results]
#   .story-credit                    - inspiration credit with the Sketchfab link
# v2 (approved 28-nov: the challenge rail of the original design becomes the scene index; direct manipulation game):
#   .story-path > li (5)             - lives in the rail (aside[data-story-orient] on desktop, inside the folded "i" on phones)
#   .story-guide img / .story-bubble - the guide may live in the rail (desktop) or in the scene (phone); always visible
#   button.story-hint + .story-hints - "ask a hint" inside the guide bubble; each press adds one hint (aria-live)
#   [data-story-zoom="in|out|reset"] - zoom buttons over the stage; probe.zoom; plain wheel scrolls the page, Ctrl+wheel zooms
#   window.__chiqaqStage.screen(order) -> {x, y} viewport CSS px of the middle of a cord; probe.step = game step (0..3)
#   [data-story-knot="25|11"][data-dir="+|-"] - knot steppers of step 2; .story-verify + .story-sum - step 3 sum lines
#   [data-story-timeline] li (>= 5)  - level 2 "history" of scene 1, each item with a source link and an inline
#                                      svg[aria-hidden] drawing of its own (approved 29-nov; no raster images)
#   probe.labelPx                    - smallest font size (CSS px) of any text drawn on the canvas at this width
# Word rule approved by the project lead on 29-nov: a word is a token with at least one letter (digits and signs such as
# 400, +, = do not count); zero-width characters (U+200B, U+200C, U+200D, U+2060, U+FEFF) are word breaks. The cap is
# measured at every game step (0 to 3), not only at one.
# Round 4 (29-nov): with the system in dark mode from the first paint, each canvas label is measured on the pixels of a
# screenshot (text against its own background, contrast >= 4.5:1), at 1440 and 375.
# Round 3 (29-nov): canvas labels never overlap each other nor the zoom buttons, sampled over time at every game step
# and at 375 and 1440; each "n · value" label sits next to its own cord; "+ knot" pressed past the goal adds nothing;
# after the last knot the keyboard focus lands on a visible control of the scene (not on BODY).
# Hardened 29-nov after the independent validation: sentences (>= 3 words) hidden in .sr-only count; the three game steps are written
# on screen; canvas labels >= 14 px; old chapters keep their explanation layers visible; no CSP filter while playing;
# knot steppers sit next to their cords; the skip link goes to scene 1; the rail guide is not cut at 1440x900.
# Round 2 (29-nov, approved mock-ups):
#   [data-story-turn]                - one short visible line next to the stage saying it is a 3D model that turns (drag / arrows)
#   [data-reveal]                    - cards and images of the five scenes that appear when they enter the screen; with reduced
#                                      motion, or when the observer never fires, they are visible anyway (never left invisible)
#   header: two button.flagbtn with svg.flag, button.theme-btn; no progress cord (button.stop), no global explanation
#           toggle and no Real/Mezclado switch
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

SHOTS = Path(r"C:\Users\Unknown Booty\Documents\Projects\Claude\ui-shots\story\escena1")
LOCALES = {"es": "es-PE", "en": "en-US"}
BREAKPOINTS = [(375, 812), (1440, 900)]
SCENE = "section#scene-1"
STAGE = "canvas[data-story-stage]"
MODEL_URL = "https://sketchfab.com/3d-models/quipu-b7be24a001f4425bb9d13d53b41c528f"
ORIENT_RE = {"es": re.compile(r"Paso\s*1\s*de\s*5", re.I), "en": re.compile(r"Step\s*1\s*of\s*5", re.I)}
RESULTS_LABEL = {"es": re.compile(r"Ver resultados", re.I), "en": re.compile(r"See results", re.I)}
SKIP_ASK = {"es": re.compile(r"Ya sabes qu[eé] es un khipu", re.I), "en": re.compile(r"already know what a khipu is", re.I)}
LEVEL3_RE = {"es": re.compile(r"Nivel III", re.I), "en": re.compile(r"Level III", re.I)}
TURN_RE = {"es": (re.compile(r"3D"), re.compile(r"g[ií]r", re.I), re.compile(r"arrastr", re.I), re.compile(r"flechas|←|→", re.I)),
           "en": (re.compile(r"3D"), re.compile(r"turn|rotat", re.I), re.compile(r"drag", re.I), re.compile(r"arrow|←|→", re.I))}
INSPIRED_RE = {"es": re.compile(r"inspirad", re.I), "en": re.compile(r"inspired", re.I)}
ALLOWED_HOSTS = ("fonts.googleapis.com", "fonts.gstatic.com")
MAX_WORDS = 90

results: list[tuple[str, bool, str]] = []


def check(name: str, ok: bool, detail: str = "") -> None:
    results.append((name, bool(ok), detail))
    print(f"{'PASS' if ok else 'FAIL'}  {name}" + (f"  ({detail})" if detail else ""), flush=True)


def new_page(browser, lang: str, w: int, h: int, *, reduced: bool = False, logs: list[str] | None = None,
             reqs: list[str] | None = None):
    ctx = browser.new_context(locale=LOCALES[lang], viewport={"width": w, "height": h},
                              reduced_motion="reduce" if reduced else "no-preference", color_scheme="light")
    page = ctx.new_page()
    if logs is not None:
        page.on("console", lambda m: logs.append(f"console: {m.text}") if m.type == "error" else None)
        page.on("pageerror", lambda e: logs.append(f"pageerror: {e}"))
    if reqs is not None:
        page.on("request", lambda r: reqs.append(r.url))
    return page


def load(page, url: str, lang: str) -> None:
    page.goto(url, wait_until="load")
    try:
        page.wait_for_selector(STAGE, state="attached", timeout=20000)
    except Exception:
        pass  # a page without the stage still gets every check (they fail on their own)
    # Make sure the requested language is active (the site may default to ES).
    btn = page.locator(f"button[lang='{lang}'], button[data-lang='{lang}']").first
    if btn.count() and page.evaluate("document.documentElement.lang").split("-")[0] != lang:
        btn.click()
    page.wait_for_timeout(900)


def probe(page):
    return page.evaluate("""() => { const s = window.__chiqaqStage; if (!s) return null;
      return {level: s.level, yaw: s.yaw, pitch: s.pitch, selected: s.selected, cords: s.cords(),
              zoom: s.zoom, step: s.step, labelPx: s.labelPx}; }""")


def visible_cords(p) -> list[dict]:
    return [c for c in (p or {}).get("cords", []) if c.get("visible")]


def lane_spacing(cords: list[dict]) -> float:
    lanes = sorted(c["lane"] for c in cords)
    gaps = [b - a for a, b in zip(lanes, lanes[1:]) if b - a > 0]
    return min(gaps) if gaps else 0.0


def max_lateral(page, samples: int = 10, every: int = 150) -> tuple[float, float]:
    """Largest |x - lane| of any visible cord over ~1.5 s, and the lane spacing."""
    worst, spacing = 0.0, 0.0
    for _ in range(samples):
        cords = visible_cords(probe(page))
        spacing = lane_spacing(cords) or spacing
        for c in cords:
            worst = max(worst, abs(c["x"] - c["lane"]))
        page.wait_for_timeout(every)
    return worst, spacing


def text(page, sel: str) -> str:
    loc = page.locator(sel).first
    return loc.inner_text(timeout=3000) if loc.count() else ""


def box(page, sel: str):
    loc = page.locator(sel).first
    return loc.bounding_box() if loc.count() and loc.is_visible() else None


def visible_words(page, sel: str) -> int:
    return page.evaluate("""(sel) => { const root = document.querySelector(sel); if (!root) return 9999;
      const toks = (t) => t.replace(/[\\u200b\\u200c\\u200d\\u2060\\ufeff]/g, ' ').split(/\\s+/).filter(x => /\\p{L}/u.test(x));
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n = 0, node;
      while ((node = w.nextNode())) { const e = node.parentElement; if (!e) continue;
        if (e.closest('canvas,[hidden],[aria-hidden="true"]')) continue;
        const cs = getComputedStyle(e); const r = e.getBoundingClientRect();
        const srEl = e.closest('.sr-only, .visually-hidden');
        if (srEl) {
          // a hidden sentence (>= 3 words) still counts when its container is on screen; short readings of symbols
          // (e.g. "más" for "+") are an accessibility aid and do not count.
          const host = srEl.parentElement; const hr = host ? host.getBoundingClientRect() : {width: 0, height: 0};
          const hcs = host ? getComputedStyle(host) : null;
          const k = toks(node.textContent).length;
          if (k >= 3 && hcs && hcs.display !== 'none' && hcs.visibility !== 'hidden' && hr.width > 0 && hr.height > 0) n += k;
          continue;
        }
        if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0 || r.width === 0 || r.height === 0) continue;
        n += toks(node.textContent).length; }
      return n; }""", sel)


def small_text(page, sel: str) -> list[str]:
    return page.evaluate("""(sel) => { const root = document.querySelector(sel); if (!root) return ['no scene'];
      const bad = []; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let node;
      while ((node = w.nextNode())) { const t = node.textContent.trim(); const e = node.parentElement; if (!t || !e) continue;
        if (e.closest('canvas,[hidden],.sr-only')) continue; const cs = getComputedStyle(e);
        if (cs.display === 'none' || cs.visibility === 'hidden' || e.getBoundingClientRect().width === 0) continue;
        const px = parseFloat(cs.fontSize); const mono = /mono|consolas|courier/i.test(cs.fontFamily);
        if (px < (mono ? 14 : 16) - 0.01) bad.push(`${t.slice(0, 24)}=${px}`); }
      return bad.slice(0, 6); }""", sel)


def small_targets(page, sel: str) -> list[str]:
    return page.evaluate("""(sel) => { const root = document.querySelector(sel); if (!root) return ['no scene'];
      return [...root.querySelectorAll('button, a[href], [role=button], input, select')].filter(e => {
        const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
        return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && (r.width < 44 || r.height < 44); })
        .map(e => `${(e.textContent || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 20)} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`).slice(0, 6); }""", sel)


def drag(page, b, dx: float, dy: float) -> None:
    x, y = b["x"] + b["width"] * 0.3, b["y"] + b["height"] * 0.5
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + dx, y + dy, steps=10)
    page.mouse.up()
    page.wait_for_timeout(300)


def run_case(browser, url: str, lang: str, w: int, h: int, tag: str) -> None:
    logs: list[str] = []
    reqs: list[str] = []
    page = new_page(browser, lang, w, h, logs=logs, reqs=reqs)
    load(page, url, lang)

    # S1 - scene 1 is the first thing on the page, two panels, first screen at 1440.
    first = page.evaluate("""() => { const s = document.querySelector('section[data-scene]');
      return s ? s.id : null; }""")
    check(f"{tag} S1 scene-1 is the first scene", first == "scene-1", f"first={first}")
    play, chal = box(page, f"{SCENE} .story-panel--play"), box(page, f"{SCENE} .story-panel--challenge")
    check(f"{tag} S1 two panels visible", bool(play and chal))
    if play and chal and w >= 1024:
        check(f"{tag} S1 both panels start in the first screen", play["y"] < h and chal["y"] < h,
              f"play.y={play['y']:.0f} chal.y={chal['y']:.0f}")
        check(f"{tag} S1 panels side by side", abs(play["y"] - chal["y"]) < 40 and play["x"] < chal["x"])
    if play and chal and w < 768:
        check(f"{tag} S1 play panel comes first on a phone", play["y"] < chal["y"])
    old = page.evaluate("""() => ['#cover', '#top-search', '#nivel-iii', '#reto'].filter(s => {
      const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect();
      const cs = getComputedStyle(e); return cs.display !== 'none' && r.height > 0; })""")
    check(f"{tag} S1 old opening blocks gone", old == [], f"still visible: {old}")

    # S2 - orientation at top-left.
    ob = box(page, "[data-story-orient]")
    otext = page.locator("[data-story-orient]").first.inner_text() if ob else ""
    check(f"{tag} S2 orientation visible at top-left", bool(ob) and ob["x"] < 240 and ob["y"] < 120,
          f"box={ob and (round(ob['x']), round(ob['y']))}")
    check(f"{tag} S2 orientation says step 1 of 5", bool(ORIENT_RE[lang].search(otext)), otext[:60])
    ib = box(page, "[data-story-orient] .story-i")
    check(f"{tag} S2 'i' button >= 44 px", bool(ib) and ib["width"] >= 44 and ib["height"] >= 44)
    if ib:
        before = page.locator("[data-story-orient] .story-i").first.get_attribute("aria-expanded")
        page.locator("[data-story-orient] .story-i").first.click()
        after = page.locator("[data-story-orient] .story-i").first.get_attribute("aria-expanded")
        check(f"{tag} S2 'i' toggles aria-expanded", before in ("true", "false") and after != before, f"{before}->{after}")
        page.locator("[data-story-orient] .story-i").first.click()

    # S3 - the guide is there and stays there (rail on desktop, scene on phones), and it gives hints.
    check(f"{tag} S3 guide visible", bool(box(page, ".story-guide img")) and
          len(text(page, ".story-guide .story-bubble").strip()) > 10)
    hint = page.locator(".story-guide button.story-hint").first
    if hint.count() and hint.is_visible():
        hb = hint.bounding_box()
        n0 = page.locator(".story-guide .story-hints > *").count()
        hint.click()
        page.wait_for_timeout(300)
        n1 = page.locator(".story-guide .story-hints > *").count()
        live = page.locator(".story-guide .story-hints").first.get_attribute("aria-live")
        check(f"{tag} S3 hint button >= 44 px adds one hint (aria-live)",
              hb["height"] >= 44 and n1 == n0 + 1 and live in ("polite", "assertive"), f"{n0}->{n1} live={live}")
    else:
        check(f"{tag} S3 hint button visible in the guide", False)
    toggles = page.locator("button[aria-pressed]").filter(has_text=re.compile(r"explicaci|explanation", re.I))
    check(f"{tag} S3/S16 no global explanation toggle", toggles.count() == 0)

    # S4 - 3D stage by levels, 360 rotation, cords never leave their lane.
    p = probe(page)
    check(f"{tag} S4 stage probe present", p is not None)
    if p is not None:
        counts = {}
        for lv, want in (("1", 3), ("2", 7), ("3", 26)):
            btn = page.locator(f"{SCENE} [data-story-level='{lv}']").first
            if btn.count():
                btn.click()
                page.wait_for_timeout(700)
                pressed = btn.get_attribute("aria-pressed")
                counts[lv] = len(visible_cords(probe(page)))
                check(f"{tag} S4 level {lv}: {want} cords, aria-pressed", counts[lv] == want and pressed == "true",
                      f"cords={counts[lv]} pressed={pressed}")
                bb = btn.bounding_box()
                check(f"{tag} S4 level {lv} button >= 44 px", bool(bb) and bb["height"] >= 44 and bb["width"] >= 44)
                worst, spacing = max_lateral(page)
                check(f"{tag} S4 level {lv}: no cord leaves its lane (|x-lane| <= 0.25 spacing)",
                      spacing > 0 and worst <= 0.25 * spacing, f"worst={worst:.2f} spacing={spacing:.2f}")
            else:
                check(f"{tag} S4 level {lv} button exists", False)
        page.locator(f"{SCENE} [data-story-level='1']").first.click()
        page.wait_for_timeout(700)
        sb = box(page, STAGE)
        if sb:
            y0 = probe(page)["yaw"]
            drag(page, sb, sb["width"] * 0.5, 0)
            y1 = probe(page)["yaw"]
            check(f"{tag} S4 drag rotates the khipu", abs(y1 - y0) > 0.5, f"yaw {y0:.2f}->{y1:.2f}")
            for _ in range(3):
                drag(page, sb, sb["width"] * 0.6, 0)
            y2 = probe(page)["yaw"]
            check(f"{tag} S4 full turn possible (yaw not clamped)", abs(y2 - y0) > 6.283, f"yaw moved {abs(y2 - y0):.2f} rad")
            page.locator(STAGE).first.focus()
            k0 = probe(page)["yaw"]
            page.keyboard.press("ArrowRight")
            page.wait_for_timeout(200)
            check(f"{tag} S4 arrow key rotates", probe(page)["yaw"] != k0)
            before = {c["order"]: c for c in visible_cords(probe(page))}
            page.keyboard.press("Enter")
            page.wait_for_timeout(700)
            q = probe(page)
            sel = q["selected"]
            after = {c["order"]: c for c in visible_cords(q)}
            check(f"{tag} S4 Enter selects a cord", sel in after, f"selected={sel}")
            if sel in after and sel in before:
                moved = after[sel]
                others_still = all(abs(after[o]["lane"] - before[o]["lane"]) < 1e-6 for o in after)
                check(f"{tag} S4 selected cord keeps its lane and comes forward (z changes)",
                      abs(moved["lane"] - before[sel]["lane"]) < 1e-6 and abs(moved["z"] - before[sel]["z"]) > 1 and others_still,
                      f"z {before[sel]['z']:.1f}->{moved['z']:.1f}")

    # S5 - the game: steps first, button advances, totals reach the targets.
    steps = page.locator(f"{SCENE} ol.story-steps > li")
    check(f"{tag} S5 three steps", steps.count() == 3)
    if steps.count() == 3:
        shown = [steps.nth(i).evaluate("e => { const r = e.getBoundingClientRect(); const t = [...e.childNodes].map(n => n.textContent).join(' '); return {w: r.width, h: r.height, words: t.trim().split(/\\s+/).length, sr: !!e.querySelector('.sr-only, .visually-hidden')}; }") for i in range(3)]
        check(f"{tag} S5 the three steps are written on screen (not only for screen readers)",
              all(x["w"] > 40 and x["h"] >= 20 and x["words"] >= 3 and not x["sr"] for x in shown), str(shown))
        cur = steps.nth(0).get_attribute("aria-current")
        check(f"{tag} S5 step 1 is current", cur == "step")
        sb2, gb = box(page, f"{SCENE} ol.story-steps"), box(page, f"{SCENE} .story-go")
        check(f"{tag} S5 steps sit above the action button", bool(sb2 and gb) and sb2["y"] < gb["y"])
        for _ in range(3):
            page.locator(f"{SCENE} .story-go").first.click()
            page.wait_for_timeout(500)
        left = text(page, f"{SCENE} [data-story-total='left']")
        right = text(page, f"{SCENE} [data-story-total='right']")
        check(f"{tag} S5 totals reach 2000 and 1880 (no thousands separator)",
              re.sub(r"\s", "", left) == "2000" and re.sub(r"\s", "", right) == "1880", f"{left}/{right}")

    # S6 - the challenge panel.
    ctext = page.locator(f"{SCENE} .story-panel--challenge").first.inner_text() if chal else ""
    check(f"{tag} S6 challenge names Level III", bool(LEVEL3_RE[lang].search(ctext)))
    path = page.locator(".story-path > li")
    check(f"{tag} S6 five-step path (rail), first current",
          path.count() == 5 and path.nth(0).get_attribute("aria-current") == "step")
    if w >= 1024:
        rail = box(page, "aside[data-story-orient]")
        check(f"{tag} S6 rail visible at the left on desktop",
              bool(rail) and rail["x"] < 60 and bool(box(page, "aside[data-story-orient] .story-path")))

    # S7 - see results, outside the panels.
    rb = box(page, ".story-results")
    rtext = page.locator(".story-results").first.inner_text() if rb else ""
    check(f"{tag} S7 results button label", bool(RESULTS_LABEL[lang].search(rtext)), rtext)
    check(f"{tag} S7 results button >= 44 px", bool(rb) and rb["height"] >= 44 and rb["width"] >= 44)
    outside = page.evaluate("""() => { const b = document.querySelector('.story-results');
      return !!b && !b.closest('.story-panel'); }""")
    check(f"{tag} S7 results button outside the panels", outside)
    check(f"{tag} S7 skip question above it",
          bool(SKIP_ASK[lang].search(text(page, SCENE))))
    if rb:
        page.locator(".story-results").first.click()
        page.wait_for_timeout(1500)
        landed = page.evaluate("""() => { const t = document.querySelector('[data-story-results]'); if (!t) return null;
          const r = t.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }""")
        check(f"{tag} S7 click lands on the results", landed is True, f"landed={landed}")
        page.evaluate("scrollTo(0,0)")
        page.wait_for_timeout(500)

    # S8 - inspiration credit.
    cred = page.locator(f"{SCENE} .story-credit").first
    ctxt = cred.inner_text() if cred.count() else ""
    links = cred.locator(f"a[href='{MODEL_URL}']").count() if cred.count() else 0
    check(f"{tag} S8 credit names Daganibulo, Sketchfab, CC BY-NC 4.0 and inspiration",
          all(s in ctxt for s in ("Daganibulo", "Sketchfab", "CC BY-NC 4.0")) and bool(INSPIRED_RE[lang].search(ctxt)) and links == 1,
          ctxt[:90])

    # S23 - round 2: the scene says on screen, next to the khipu, that it is a 3D model that turns (dragging or arrow keys).
    turn = page.locator(f"{SCENE} .story-panel--play [data-story-turn]").first
    ttxt = turn.inner_text() if turn.count() and turn.is_visible() else ""
    sr = turn.evaluate("e => !!e.closest('.sr-only, .visually-hidden, [aria-hidden=\"true\"]')") if turn.count() else True
    tb, sb = (turn.bounding_box() if turn.count() and turn.is_visible() else None), box(page, f"{SCENE} .story-stagebox")
    near = bool(tb and sb) and (abs(tb["y"] - (sb["y"] + sb["height"])) <= 90 or abs(sb["y"] - (tb["y"] + tb["height"])) <= 90)
    turn_re = TURN_RE[lang]
    check(f"{tag} S23 a visible line next to the khipu says it is a 3D model that turns (drag / arrows)",
          not sr and near and all(r.search(ttxt) for r in turn_re), f"text={ascii(ttxt)} near={near}")

    # S9 - minimal and legible.
    words = visible_words(page, SCENE)
    check(f"{tag} S9 visible words in scene 1 <= {MAX_WORDS}", words <= MAX_WORDS, f"words={words}")
    check(f"{tag} S9 no text below 16 px (14 mono)", small_text(page, SCENE) == [], str(small_text(page, SCENE)))
    lp = (probe(page) or {}).get("labelPx")
    check(f"{tag} S9 canvas labels >= 14 px", isinstance(lp, (int, float)) and lp >= 14, f"labelPx={lp}")
    check(f"{tag} S9 targets >= 44 px", small_targets(page, SCENE) == [], str(small_targets(page, SCENE)))

    # S12 - zoom like a map: buttons, reset, plain wheel keeps scrolling the story, Ctrl+wheel zooms.
    zb = {k: box(page, f"[data-story-zoom='{k}']") for k in ("in", "out", "reset")}
    check(f"{tag} S12 zoom buttons +/-/reset >= 44 px",
          all(v and v["width"] >= 44 and v["height"] >= 44 for v in zb.values()), str({k: bool(v) for k, v in zb.items()}))
    pz = probe(page)
    if all(zb.values()) and pz is not None and "zoom" in pz:
        z0 = pz["zoom"]
        page.locator("[data-story-zoom='in']").first.click()
        page.wait_for_timeout(300)
        z1 = probe(page)["zoom"]
        page.locator("[data-story-zoom='reset']").first.click()
        page.wait_for_timeout(400)
        z2 = probe(page)["zoom"]
        check(f"{tag} S12 + zooms in and reset returns", z1 > z0 and abs(z2 - z0) < 1e-6, f"{z0}->{z1}->{z2}")
        sb3 = box(page, STAGE)
        if sb3:
            page.mouse.move(sb3["x"] + sb3["width"] / 2, sb3["y"] + sb3["height"] / 2)
            y0, zz = page.evaluate("scrollY"), probe(page)["zoom"]
            page.mouse.wheel(0, 300)
            page.wait_for_timeout(500)
            check(f"{tag} S12 plain wheel scrolls the page, not the zoom",
                  page.evaluate("scrollY") != y0 and probe(page)["zoom"] == zz)
            page.evaluate("scrollTo(0,0)")
            page.wait_for_timeout(400)
            sb3 = box(page, STAGE)
            if sb3:
                page.mouse.move(sb3["x"] + sb3["width"] / 2, sb3["y"] + sb3["height"] / 2)
                page.keyboard.down("Control")
                page.mouse.wheel(0, -300)
                page.keyboard.up("Control")
                page.wait_for_timeout(400)
                check(f"{tag} S12 Ctrl+wheel zooms", probe(page)["zoom"] != zz)
            page.locator("[data-story-zoom='reset']").first.click()
            page.wait_for_timeout(300)
    else:
        check(f"{tag} S12 probe exposes zoom", False)

    # S16 - header kept from the original design, without the removed controls.
    flags = page.locator("header button.flagbtn svg.flag").count()
    check(f"{tag} S16 two flag buttons and the theme button",
          flags == 2 and page.locator("header button.theme-btn").count() == 1, f"flags={flags}")
    gone = page.evaluate("""() => ({stop: document.querySelectorAll('header button.stop').length,
      mix: [...document.querySelectorAll('header button')].filter(b => /mezclado|shuffled/i.test(b.textContent)).length})""")
    check(f"{tag} S16 no progress cord and no Real/Mezclado in the header", gone["stop"] == 0 and gone["mix"] == 0, str(gone))
    if w < 768:
        hb2 = box(page, "header")
        check(f"{tag} S16 phone header <= 112 px tall", bool(hb2) and hb2["height"] <= 112, f"h={hb2 and round(hb2['height'])}")

    # S18 - history timeline at level 2 of scene 1.
    n_tl = page.locator("[data-story-timeline] li").count()
    srcs = page.locator("[data-story-timeline] li a[href^='http']").count()
    check(f"{tag} S18 timeline with >= 5 milestones, each with a source link", n_tl >= 5 and srcs >= n_tl,
          f"items={n_tl} links={srcs}")
    pics = page.locator("[data-story-timeline] li svg[aria-hidden='true']").count()
    raster = page.locator("[data-story-timeline] li img").count()
    check(f"{tag} S18 each milestone has its own drawn illustration (inline SVG, no raster image)",
          n_tl >= 5 and pics >= n_tl and raster == 0, f"svg={pics} img={raster} items={n_tl}")

    # S19 - decision of the project lead (29-nov): with the five scenes built, the old page below them is retired.
    # Before, this check required the old chapters' explanation layers to be visible; now it requires them gone and
    # the story to end with scene 5 (only the footer may follow).
    old = page.evaluate("""() => ['#ch0', '#ch1', '#ch2', '#ch3', '#ch4', '#ch5', '#search', '#method', '#khipu3d', '#digitize',
        '#closing', '#glosario', '#nivel-i', '#nivel-ii', '#nivel-iii'].filter(s => { const e = document.querySelector(s);
        if (!e) return false; const cs = getComputedStyle(e); const r = e.getBoundingClientRect();
        return cs.display !== 'none' && cs.visibility !== 'hidden' && r.height > 0; })""")
    check(f"{tag} S19 the old page below the scenes is retired", old == [], f"still visible: {old}")
    tail = page.evaluate("""() => { const s5 = document.querySelector('section#scene-5'); if (!s5) return 'no scene-5';
      const b5 = s5.getBoundingClientRect().bottom + scrollY; const below = [...document.querySelectorAll('main section, main > div')]
        .filter(e => !e.closest('section[data-scene]') && !e.querySelector('section[data-scene]') && e.getBoundingClientRect().top + scrollY >= b5 - 1
          && e.getBoundingClientRect().height > 40 && getComputedStyle(e).display !== 'none');
      return below.map(e => e.id || e.className).slice(0, 4); }""")
    check(f"{tag} S19 nothing but the footer follows scene 5", tail == [], str(tail))
    skip = page.evaluate("""() => { const a = [...document.querySelectorAll('a[href^="#"]')].find(x => /saltar|skip/i.test(x.textContent));
      return a ? a.getAttribute('href') : null; }""")
    check(f"{tag} S19 skip link goes to scene 1", skip == "#scene-1", f"href={skip}")
    if w >= 1024:
        page.evaluate("scrollTo(0,0)")
        page.wait_for_timeout(300)
        gb = box(page, "aside[data-story-orient] .story-guide img")
        check(f"{tag} S19 rail guide fully visible in the first screen", bool(gb) and gb["y"] + gb["height"] <= h + 1,
              f"bottom={gb and round(gb['y'] + gb['height'])} vh={h}")

    # S11 - clean page.
    sw = page.evaluate("document.documentElement.scrollWidth")
    check(f"{tag} S11 no horizontal scroll", sw <= w, f"scrollWidth={sw}")
    ext = sorted({re.sub(r"^https?://([^/]+).*", r"\1", u) for u in reqs if u.startswith("http")
                  and not any(hh in u for hh in ALLOWED_HOSTS) and not u.startswith(url.rstrip("/").rsplit("/", 1)[0])
                  and "localhost" not in u and "pages.dev" not in u})
    check(f"{tag} S11 no external requests", ext == [], str(ext))
    SHOTS.mkdir(parents=True, exist_ok=True)
    page.evaluate("scrollTo(0,0)")
    page.wait_for_timeout(300)
    mark = len(logs)
    page.screenshot(path=str(SHOTS / f"{tag}.png"))
    errs = logs[:mark] + [m for m in logs[mark:] if "Refused to apply a stylesheet" not in m]
    check(f"{tag} S11 console errors = 0", errs == [], "; ".join(errs[:3]))
    page.context.close()


def run_game(browser, url: str, lang: str, w: int, h: int, tag: str) -> None:
    """S13-S15: the game is played by hand: drag cord 13 across, knot 25 and 11 with the steppers, verify the sums."""
    logs: list[str] = []
    page = new_page(browser, lang, w, h, logs=logs)
    load(page, url, lang)
    p = probe(page)
    if p is None or "step" not in p:
        check(f"{tag} S13 probe exposes step and screen()", False)
        page.context.close()
        return
    page.locator(STAGE).first.scroll_into_view_if_needed()
    page.wait_for_timeout(400)
    p = probe(page)
    step_words = [visible_words(page, SCENE)]
    pt = page.evaluate("() => window.__chiqaqStage.screen(13)")
    sb = box(page, STAGE)
    check(f"{tag} S13 screen(13) inside the stage",
          bool(pt and sb) and sb["x"] <= pt["x"] <= sb["x"] + sb["width"] and sb["y"] <= pt["y"] <= sb["y"] + sb["height"], str(pt))
    if pt and sb:
        page.mouse.move(pt["x"], pt["y"])
        page.mouse.down()
        page.mouse.move(pt["x"] + sb["width"] * 0.35, pt["y"], steps=12)
        mid = probe(page)
        page.mouse.up()
        page.wait_for_timeout(800)
        q = probe(page)
        c13 = {c["order"]: c for c in q["cords"]}.get(13, {})
        check(f"{tag} S13 dragging cord 13 does not rotate the khipu", abs(mid["yaw"] - p["yaw"]) < 1e-6,
              f"yaw {p['yaw']:.3f}->{mid['yaw']:.3f}")
        check(f"{tag} S13 cord 13 lands in the right block and step 2 starts", q["step"] == 1 and c13.get("lane", -1) > 0,
              f"step={q['step']} lane={c13.get('lane')}")
        step_words.append(visible_words(page, SCENE))
    for cord, n in (("25", 5), ("11", 4)):
        plus = page.locator(f"[data-story-knot='{cord}'][data-dir='+']").first
        ok = bool(plus.count()) and plus.is_visible()
        bb = plus.bounding_box() if ok else None
        cp = page.evaluate(f"() => window.__chiqaqStage.screen({cord})")
        near = bool(bb and cp and sb) and abs(bb["x"] + bb["width"] / 2 - cp["x"]) <= 120 and sb["y"] - 10 <= bb["y"] <= sb["y"] + sb["height"] + 60
        check(f"{tag} S14 knot stepper for cord {cord} sits next to its cord", near,
              f"btn={bb and round(bb['x'] + bb['width'] / 2)} cord={cp and round(cp['x'])}")
        check(f"{tag} S14 knot + for cord {cord} visible, >= 44 px", bool(bb) and bb["width"] >= 44 and bb["height"] >= 44)
        if ok:
            for _ in range(n):
                plus.click()
                page.wait_for_timeout(120)
    page.wait_for_timeout(500)
    left = re.sub(r"\s", "", text(page, f"{SCENE} [data-story-total='left']"))
    right = re.sub(r"\s", "", text(page, f"{SCENE} [data-story-total='right']"))
    st = probe(page)["step"]
    step_words.append(visible_words(page, SCENE))
    over = page.locator(f"[data-story-knot='25'][data-dir='+']").first
    if over.count() and over.is_visible() and over.is_enabled():
        over.click()
        page.wait_for_timeout(200)
    check(f"{tag} S14 '+ knot' stops at the goal", re.sub(r"\s", "", text(page, f"{SCENE} [data-story-total='left']")) == left,
          text(page, f"{SCENE} [data-story-total='left']"))
    check(f"{tag} S14 knotting by hand reaches 2000 / 1880 and step 3", left == "2000" and right == "1880" and st == 2,
          f"{left}/{right} step={st}")
    ver = page.locator(f"{SCENE} .story-verify").first
    if ver.count() and ver.is_visible():
        ver.click()
        page.wait_for_timeout(3000)
        sums = text(page, f"{SCENE} .story-sum")
        step_words.append(visible_words(page, SCENE))
        check(f"{tag} S15 verify shows the sums line by line",
              bool(re.search(r"=\s*2000", sums)) and bool(re.search(r"=\s*1880", sums)) and probe(page)["step"] == 3, sums[:120])
    else:
        check(f"{tag} S15 verify button visible after step 2", False)
    check(f"{tag} S9 words <= {MAX_WORDS} at every game step", max(step_words) <= MAX_WORDS, str(step_words))
    zw = page.evaluate("() => /[\\u200b\\u200c\\u200d\\u2060\\ufeff]/.test(document.querySelector('section#scene-1')?.textContent || '')")
    check(f"{tag} S9 no zero-width characters in scene 1 text", not zw)
    check(f"{tag} S15 console errors = 0 while playing", logs == [], "; ".join(logs[:3]))
    page.context.close()


def run_tap(browser, url: str, w: int, h: int, tag: str) -> None:
    """S20 - step 2 can be done only by tapping the chosen cords 25 and 11 on the canvas."""
    page = new_page(browser, "es", w, h)
    load(page, url, "es")
    page.locator(STAGE).first.scroll_into_view_if_needed()
    page.wait_for_timeout(400)
    if probe(page) is None or "step" not in (probe(page) or {}):
        check(f"{tag} S20 probe ready", False)
        page.context.close()
        return
    page.locator(f"{SCENE} .story-go").first.click()
    page.wait_for_timeout(800)
    for cord, n in ((25, 5), (11, 4)):
        for _ in range(n + 1):
            pt = page.evaluate(f"() => window.__chiqaqStage.screen({cord})")
            if pt:
                page.mouse.click(pt["x"], pt["y"])
                page.wait_for_timeout(200)
    page.wait_for_timeout(500)
    left = re.sub(r"\s", "", text(page, f"{SCENE} [data-story-total='left']"))
    right = re.sub(r"\s", "", text(page, f"{SCENE} [data-story-total='right']"))
    st = (probe(page) or {}).get("step")
    check(f"{tag} S20 tapping cords 25 and 11 knots them up to the goal (2000 / 1880) and opens step 3",
          left == "2000" and right == "1880" and st == 2, f"{left}/{right} step={st}")
    page.context.close()


def label_trouble(page) -> list[str]:
    return page.evaluate("""() => { const s = window.__chiqaqStage; if (!s || !s.labels) return ['no labels()'];
      const L = s.labels(); const bad = [];
      const hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) if (hit(L[i], L[j])) bad.push(L[i].text + ' x ' + L[j].text);
      for (const z of document.querySelectorAll('[data-story-zoom]')) { const r = z.getBoundingClientRect();
        for (const l of L) if (hit(l, r)) bad.push(l.text + ' x zoom'); }
      for (const l of L) { const m = /^(\\d+)/.exec(l.text); if (!m || !s.screen) continue; const pt = s.screen(+m[1]);
        if (pt && Math.abs((l.left + l.right) / 2 - pt.x) > 80) bad.push(l.text + ' far from its cord'); }
      return bad.slice(0, 4); }""")


def run_labels(browser, url: str, w: int, h: int, tag: str) -> None:
    """S21 - labels stay apart over time at every game step; S22 - the knot cap and the keyboard focus."""
    page = new_page(browser, "es", w, h)
    load(page, url, "es")
    page.locator(STAGE).first.scroll_into_view_if_needed()
    page.wait_for_timeout(500)
    if probe(page) is None:
        check(f"{tag} S21 probe ready", False)
        page.context.close()
        return
    seen = []

    def sample(n=12):
        for _ in range(n):
            seen.extend(label_trouble(page))
            page.wait_for_timeout(110)

    sample()
    page.locator(f"{SCENE} .story-go").first.click()
    page.wait_for_timeout(700)
    sample()
    plus25 = page.locator(f"{SCENE} [data-story-knot='25'][data-dir='+']").first
    plus11 = page.locator(f"{SCENE} [data-story-knot='11'][data-dir='+']").first
    for _ in range(7):
        if plus25.count() and plus25.is_enabled():
            plus25.click()
            page.wait_for_timeout(100)
    left_after = re.sub(r"\s", "", text(page, f"{SCENE} [data-story-total='left']"))
    check(f"{tag} S22 '+ knot' pressed past the goal stops at it", left_after == "2000", left_after)
    sample(6)
    if plus11.count():
        plus11.focus()
        for _ in range(4):
            page.keyboard.press("Enter")
            page.wait_for_timeout(150)
    page.wait_for_timeout(400)
    focus = page.evaluate("""() => { const a = document.activeElement; if (!a || a === document.body) return 'BODY';
      const r = a.getBoundingClientRect(); return (a.closest('section#scene-1') && r.width > 0 && !a.disabled) ? 'ok' : a.tagName; }""")
    check(f"{tag} S22 after the last knot the keyboard focus stays on a visible control of the scene", focus == "ok", focus)
    sample()
    ver = page.locator(f"{SCENE} .story-verify").first
    if ver.count() and ver.is_visible():
        ver.click()
        page.wait_for_timeout(1500)
        sample()
    check(f"{tag} S21 canvas labels never overlap each other or the zoom buttons, and sit by their cord", seen == [],
          str(sorted(set(seen))[:4]))
    page.context.close()


def _lum(c):
    def ch(v):
        v = v / 255
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    return 0.2126 * ch(c[0]) + 0.7152 * ch(c[1]) + 0.0722 * ch(c[2])


def label_contrast(png_bytes, boxes, dpr):
    """Smallest contrast between the text pixels and the background pixels inside each label box of the screenshot."""
    import io
    from PIL import Image
    img = Image.open(io.BytesIO(png_bytes)).convert("RGB")
    worst = 99.0
    for b in boxes:
        box = (int(b["left"] * dpr), int(b["top"] * dpr), int(b["right"] * dpr), int(b["bottom"] * dpr))
        if box[2] - box[0] < 3 or box[3] - box[1] < 3:
            continue
        px = list(img.crop(box).getdata())
        counts = {}
        for c in px:
            counts[c] = counts.get(c, 0) + 1
        bg = max(counts, key=counts.get)
        lb = _lum(bg)
        far = max(px, key=lambda c: abs(_lum(c) - lb))
        lt = _lum(far)
        hi, lo = max(lb, lt), min(lb, lt)
        worst = min(worst, (hi + 0.05) / (lo + 0.05))
    return worst


def run_dark_labels(browser, url: str) -> None:
    for w, h in ((1440, 900), (375, 812)):
        ctx = browser.new_context(locale="es-PE", viewport={"width": w, "height": h}, color_scheme="dark")
        page = ctx.new_page()
        load(page, url, "es")
        page.locator(STAGE).first.scroll_into_view_if_needed()
        page.wait_for_timeout(900)
        worst = 99.0
        for step in range(3):
            boxes = page.evaluate("() => window.__chiqaqStage && window.__chiqaqStage.labels ? window.__chiqaqStage.labels() : []")
            shot = page.screenshot()
            if boxes:
                worst = min(worst, label_contrast(shot, boxes, 1))
            go = page.locator(f"{SCENE} .story-go").first
            if go.count() and go.is_visible():
                go.click()
                page.wait_for_timeout(900)
        check(f"dark-{w} S17 canvas labels readable on the real pixels (contrast >= 4.5:1)", worst >= 4.5, f"worst={worst:.2f}")
        ctx.close()


def run_dark(browser, url: str) -> None:
    logs: list[str] = []
    ctx = browser.new_context(locale="es-PE", viewport={"width": 1440, "height": 900}, color_scheme="dark")
    page = ctx.new_page()
    page.on("console", lambda m: logs.append(m.text) if m.type == "error" else None)
    load(page, url, "es")
    lum = page.evaluate("""() => { const c = getComputedStyle(document.body).backgroundColor.match(/[0-9.]+/g).map(Number);
      return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255; }""")
    check("dark S17 page turns dark and scene 1 + guide stay visible",
          lum < 0.35 and bool(box(page, SCENE)) and bool(box(page, ".story-guide img")), f"lum={lum:.2f}")
    check("dark S17 small text and targets still pass", small_text(page, SCENE) == [] and small_targets(page, SCENE) == [])
    SHOTS.mkdir(parents=True, exist_ok=True)
    mark = len(logs)
    page.screenshot(path=str(SHOTS / "dark-es-1440.png"))
    errs = logs[:mark] + [m for m in logs[mark:] if "Refused to apply a stylesheet" not in m]
    check("dark S17 console errors = 0", errs == [], "; ".join(errs[:3]))
    ctx.close()


def run_reduced(browser, url: str) -> None:
    page = new_page(browser, "es", 1440, 900, reduced=True)
    load(page, url, "es")
    a = probe(page)
    page.wait_for_timeout(1200)
    b = probe(page)
    same = a and b and all(abs(x["x"] - y["x"]) < 1e-6 and abs(x["z"] - y["z"]) < 1e-6
                           for x, y in zip(a["cords"], b["cords"]))
    check("reduced S10 stage is still with reduced motion", bool(same))
    anims = page.evaluate(f"""() => document.getAnimations().filter(a => {{ const t = a.effect && a.effect.target;
      return t && t.closest && t.closest('{SCENE}') && a.playState === 'running'; }}).length""")
    check("reduced S10 no running animations in scene 1", anims == 0, f"running={anims}")
    page.context.close()


REVEAL_OPACITY = """(sel) => [...document.querySelectorAll(sel)].map(e => {
  const r = e.getBoundingClientRect();
  return {op: +getComputedStyle(e).opacity, tf: getComputedStyle(e).transform, top: r.top, bottom: r.bottom,
          scene: (e.closest('section[data-scene]') || {}).id || ''}; })"""
NOOP_IO = """window.IntersectionObserver = class { constructor() {} observe() {} unobserve() {} disconnect() {}
  takeRecords() { return []; } };"""


def jump(page, scene_id: str) -> None:
    page.evaluate(f"""() => {{ const s = document.getElementById('{scene_id}'); if (s)
      window.scrollTo({{top: s.getBoundingClientRect().top + scrollY, behavior: 'instant'}}); }}""")


def reveal_state(page, scene_id: str | None = None):
    sel = f"section#{scene_id} [data-reveal]" if scene_id else "section[data-scene] [data-reveal]"
    return page.evaluate(REVEAL_OPACITY, sel)


def in_view_hidden(page) -> list[str]:
    """[data-reveal] elements on screen or above it (already passed) that are still not fully visible."""
    vh = page.evaluate("innerHeight")
    return [f"{e['scene']}:{e['op']:.2f}" for e in reveal_state(page) if e["top"] < vh - 60 and e["op"] < 0.99]


def run_reveal(browser, url: str) -> None:
    """R1-R4 - round 2: cards and images of the five scenes appear when they enter the screen; reduced motion and a
    silent observer never leave them invisible."""
    page = new_page(browser, "es", 1440, 900)
    load(page, url, "es")
    page.wait_for_timeout(600)
    per = {f"scene-{i}": len(reveal_state(page, f"scene-{i}")) for i in range(1, 6)}
    check("reveal R1 every scene (1-5) has elements that appear on scroll", all(n >= 1 for n in per.values()), str(per))
    s1 = reveal_state(page, "scene-1")
    below = [e for e in reveal_state(page, "scene-3") if e["top"] > page.evaluate("innerHeight") + 50]
    check("reveal R2 scene 1 is visible at load and scene 3 waits below the screen (hidden until it enters)",
          bool(s1) and all(e["op"] >= 0.99 for e in s1) and bool(below) and all(e["op"] <= 0.05 for e in below),
          f"s1={[round(e['op'], 2) for e in s1]} s3={[round(e['op'], 2) for e in below]}")
    ok_scenes = []
    for sid in ("scene-2", "scene-3", "scene-4", "scene-5"):
        jump(page, sid)
        page.wait_for_timeout(1300)
        st = reveal_state(page, sid)
        vh = page.evaluate("innerHeight")
        ok_scenes.append(all(e["op"] >= 0.99 for e in st if e["top"] < vh - 60))
    left = in_view_hidden(page)
    check("reveal R2 each scene appears when it enters the screen; nothing above the screen stays hidden",
          all(ok_scenes) and left == [], f"scenes={ok_scenes} hidden={left}")
    page.evaluate("scrollTo({top: document.documentElement.scrollHeight, behavior: 'instant'})")
    page.wait_for_timeout(1300)
    left = in_view_hidden(page)
    check("reveal R2 a jump to the end leaves nothing hidden on or above the screen", left == [], str(left))
    page.context.close()

    page = new_page(browser, "es", 1440, 900, reduced=True)
    load(page, url, "es")
    allr = reveal_state(page)
    check("reveal R3 reduced motion: every card and image is visible at once, without moving",
          bool(allr) and all(e["op"] >= 0.99 and e["tf"] in ("none", "") for e in allr),
          str([(e["scene"], e["op"], e["tf"]) for e in allr if e["op"] < 0.99 or e["tf"] not in ("none", "")][:4]))
    page.context.close()

    for w, h in ((1440, 900), (375, 812)):
        page = new_page(browser, "es", w, h)
        page.add_init_script(NOOP_IO)
        page.goto(url, wait_until="load")
        page.wait_for_timeout(1800)
        first = in_view_hidden(page)
        jump(page, "scene-3")
        page.wait_for_timeout(1500)
        mid = in_view_hidden(page)
        page.evaluate("scrollTo({top: document.documentElement.scrollHeight, behavior: 'instant'})")
        page.wait_for_timeout(1500)
        end = in_view_hidden(page)
        n = len(reveal_state(page))
        check(f"reveal R4-{w} fallback: with an observer that never fires, nothing on or above the screen stays hidden",
              n > 0 and first == [] and mid == [] and end == [], f"n={n} load={first} scene3={mid} end={end}")
        page.context.close()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", required=True)
    ap.add_argument("--browser", default="chromium", choices=["chromium", "firefox", "webkit"])
    a = ap.parse_args()
    with sync_playwright() as pw:
        browser = getattr(pw, a.browser).launch()
        for lang in ("es", "en"):
            for w, h in BREAKPOINTS:
                run_case(browser, a.url, lang, w, h, f"{a.browser}-{lang}-{w}")
                run_game(browser, a.url, lang, w, h, f"{a.browser}-{lang}-{w}-game")
        run_tap(browser, a.url, 1440, 900, f"{a.browser}-tap-1440")
        run_tap(browser, a.url, 375, 812, f"{a.browser}-tap-375")
        for lw, lh in ((1440, 900), (375, 812)):
            run_labels(browser, a.url, lw, lh, f"{a.browser}-labels-{lw}")
        run_dark(browser, a.url)
        run_dark_labels(browser, a.url)
        run_reduced(browser, a.url)
        run_reveal(browser, a.url)
        browser.close()
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} checks passed")
    print("RESULT: PASS" if not failed else "RESULT: FAIL")
    return 0 if not failed else 1


if __name__ == "__main__":
    sys.exit(main())
