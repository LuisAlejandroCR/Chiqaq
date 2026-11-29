#!/usr/bin/env python3
# ui_story2_check.py: fixed verifier of storytelling scene 2 ("Explora": the Huánuco model) of the explorer.
# Playwright (Python) drives the page in ES and EN at 375 and 1440 px; it ends with "RESULT: PASS" or "RESULT: FAIL" (exit 1).
# Usage: python scripts/ui_story2_check.py --url http://localhost:4321/ [--browser chromium|firefox|webkit]
# It is not edited to make a criterion pass: a failing criterion is fixed in the page.
#
# Page contract read by this script (scene 2):
#   section#scene-2[data-scene="2"]   - the second scene; panels .story-panel--play (khipu) and .story-panel--meaning
#   aside[data-story-orient] .story-path > li - the rail; while scene 2 is in view, its 2nd item is aria-current="step"
#   .story-guide .story-bubble        - the guide's line changes for scene 2
#   canvas[data-story-stage="2"]      - the 3D khipu of scene 2; levels [data-story2-level="1|2|3"] (aria-pressed)
#   window.__chiqaqStage2             - read-only probe: {level, yaw, zoom, picked, cords(): [{order, lane, x, z, visible, block}]}
#                                       block is "st" (cords 1-6, 25), "lo" (7-21, 26) or "re" (22-24)
#   button[data-block="st|lo"]        - the two block cards (aria-pressed); their big number = the block sum
#   .story-src-i                      - source "i" buttons (aria-expanded) that open a note with a link
#   button[data-story-data]           - "Ver datos" toggle (aria-pressed, off by default); [data-story-sum] labels
#   [data-story-zoom] inside scene 2  - zoom buttons; .story-next in scene 2 - "¿hay otros así?" button
#   probe.labelPx                     - smallest font size (CSS px) of any text drawn on the canvas at this width
# Round 2 (29-nov, approved mock-ups): "Ver datos" is the data layer of the stage too: off (default) the khipu shows only its
# image (no group bars, sums or names under it: [data-story2-labels] hidden), on it shows them; E15 and the labelPx part of
# E11 are therefore measured with "Ver datos" on (the sums must still be all on screen then, nothing weaker). Touching or
# focusing a group of the khipu (pointer or keyboard) lights it and writes its sum in the hint line:
#   probe.group                       - the lit group {level, from, to, sum} or null; cords() items carry lit
#   probe.screen(order) -> {x, y}     - viewport CSS px of a point on that cord
#   .story2-card-def                  - one line per block card saying what the block is (state / local), sourced by the card's "i"
# Words: text moved to .sr-only still counts (hiding words from sight to pass the cap is not allowed).
# Hardened 29-nov after the independent validation: the 1->2 transition must happen on screen (a stage canvas at least
# half visible while the count changes), with the exact stages 3/9/23/26, at 1440 and at 375; the meaning panel keeps the
# approved title and signature sentence; level 3 shows the residual sum; every source "i" opens a linked note; no two
# controls overlap.
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from urllib.parse import urljoin

from playwright.sync_api import sync_playwright

SHOTS = Path(r"C:\Users\Unknown Booty\Documents\Projects\Claude\ui-shots\story\escena2")
LOCALES = {"es": "es-PE", "en": "en-US"}
BREAKPOINTS = [(375, 812), (1440, 900)]
SCENE = "section#scene-2"
STAGE = "canvas[data-story-stage='2']"
STEP2_RE = {"es": re.compile(r"Paso\s*2\s*de\s*5", re.I), "en": re.compile(r"Step\s*2\s*of\s*5", re.I)}
PCT_RE = {"es": re.compile(r"6,0\s*%"), "en": re.compile(r"6\.0\s*%")}
RECON_RE = {"es": re.compile(r"reconstrucci[oó]n moderna", re.I), "en": re.compile(r"modern reconstruction", re.I)}
TITLE_RE = {"es": re.compile(r"casi suman lo mismo", re.I), "en": re.compile(r"almost add up", re.I)}
SIGN_RE = {"es": re.compile(r"firma", re.I), "en": re.compile(r"signature", re.I)}
ALLOWED_HOSTS = ("fonts.googleapis.com", "fonts.gstatic.com")
MAX_WORDS = 90
ST = {1, 2, 3, 4, 5, 6, 25}
LO = set(range(7, 22)) | {26}
RE_ = {22, 23, 24}

results: list[tuple[str, bool, str]] = []


def check(name: str, ok: bool, detail: str = "") -> None:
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
    if page.locator(SCENE).count():
        page.locator(SCENE).first.scroll_into_view_if_needed()
        page.evaluate("document.querySelector('section#scene-2').scrollIntoView({block: 'start'})")
    page.wait_for_timeout(1500)


def probe(page):
    return page.evaluate("""() => { const s = window.__chiqaqStage2; if (!s) return null;
      return {level: s.level, yaw: s.yaw, zoom: s.zoom, picked: s.picked, cords: s.cords()}; }""")


def vis(p):
    return [c for c in (p or {}).get("cords", []) if c.get("visible")]


def box(page, sel):
    loc = page.locator(sel).first
    return loc.bounding_box() if loc.count() and loc.is_visible() else None


def text(page, sel):
    loc = page.locator(sel).first
    return loc.inner_text(timeout=3000) if loc.count() else ""


def set_data(page, on):
    """Turns the scene's "Ver datos" switch on or off (no-op when it is already there)."""
    tg = page.locator(f"{SCENE} button[data-story-data]").first
    if tg.count() and (tg.get_attribute("aria-pressed") == "true") != on:
        tg.click()
        page.wait_for_timeout(500)


def stage_labels(page):
    """Visible group labels under the khipu: sums ([data-story-sum] inside the stage box) and the label layers."""
    return page.evaluate("""(sel) => { const box = document.querySelector(sel + ' .story2-stagebox'); if (!box) return null;
      const shown = (e) => { const r = e.getBoundingClientRect();
        for (let a = e; a && a !== box; a = a.parentElement) { const c = getComputedStyle(a);
          if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity < 0.05 || a.hidden) return false; }
        return r.width > 0 && r.height > 0; };
      return {sums: [...box.querySelectorAll('[data-story-sum]')].filter(shown).length,
              layers: [...box.querySelectorAll('[data-story2-labels]')].filter(shown).length,
              total: box.querySelectorAll('[data-story2-labels]').length}; }""", SCENE)


def model_sums(page, url):
    """Block sums computed here from the published fixture, never read from the page text."""
    try:
        r = page.request.get(urljoin(url, "fixtures/QU1001.json"))
        cords = json.loads(r.text())["cords"]
        st = sum(c["value"] for c in cords if c["order"] in ST)
        lo = sum(c["value"] for c in cords if c["order"] in LO)
        rs = sum(c["value"] for c in cords if c["order"] in RE_)
        return st, lo, rs
    except Exception as e:  # noqa: BLE001
        return None, None, str(e)


def words(page, sel):
    return page.evaluate("""(sel) => { const root = document.querySelector(sel); if (!root) return 9999;
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n = 0, node;
      while ((node = w.nextNode())) { const e = node.parentElement; if (!e) continue;
        if (e.closest('canvas,[hidden]')) continue;
        const cs = getComputedStyle(e); const r = e.getBoundingClientRect();
        const sr = !!e.closest('.sr-only, .visually-hidden');
        if (!sr && (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0 || r.width === 0 || r.height === 0)) continue;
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


def max_lateral(page, samples=8, every=150):
    worst, spacing = 0.0, 0.0
    for _ in range(samples):
        cs = vis(probe(page))
        lanes = sorted(c["lane"] for c in cs)
        gaps = [b - a for a, b in zip(lanes, lanes[1:]) if b - a > 0]
        spacing = min(gaps) if gaps else spacing
        for c in cs:
            worst = max(worst, abs(c["x"] - c["lane"]))
        page.wait_for_timeout(every)
    return worst, spacing


def run_case(browser, url, lang, w, h, tag):
    logs, reqs = [], []
    page = new_page(browser, lang, w, h, logs=logs, reqs=reqs)
    load(page, url, lang)

    order = page.evaluate("() => [...document.querySelectorAll('section[data-scene]')].map(s => s.id)")
    check(f"{tag} E1 scene-2 is the second scene", order[:2] == ["scene-1", "scene-2"], str(order[:3]))
    play, mean = box(page, f"{SCENE} .story-panel--play"), box(page, f"{SCENE} .story-panel--meaning")
    check(f"{tag} E1 two panels visible", bool(play and mean))
    if play and mean and w >= 1024:
        check(f"{tag} E1 panels side by side", abs(play["y"] - mean["y"]) < 40 and play["x"] < mean["x"])

    # E2 - the rail follows the story and the guide speaks for scene 2.
    cur = page.evaluate("""() => { const li = [...document.querySelectorAll('.story-path > li')];
      return li.findIndex(e => e.getAttribute('aria-current') === 'step'); }""")
    check(f"{tag} E2 rail marks step 2 while scene 2 is in view", cur == 1, f"current index={cur}")
    badge = page.evaluate("() => document.querySelector('[data-story-orient]')?.textContent || ''")
    check(f"{tag} E2 orientation says step 2 of 5", bool(STEP2_RE[lang].search(badge)))
    bubble = text(page, ".story-guide .story-bubble")
    page.evaluate("scrollTo(0,0)")
    page.wait_for_timeout(900)
    bubble1 = text(page, ".story-guide .story-bubble")
    check(f"{tag} E2 the guide says something new in scene 2", len(bubble) > 10 and bubble != bubble1, bubble[:60])
    page.evaluate("document.querySelector('section#scene-2')?.scrollIntoView({block: 'start'})")
    page.wait_for_timeout(1200)

    # E3/E8 - the stage, its levels, and cords that never leave their lane.
    p = probe(page)
    check(f"{tag} E3 stage-2 probe present", p is not None)
    if p is not None:
        blocks = {c["order"]: c.get("block") for c in p["cords"]}
        okb = all(blocks.get(o) == "st" for o in ST) and all(blocks.get(o) == "lo" for o in LO) and all(blocks.get(o) == "re" for o in RE_)
        check(f"{tag} E3 blocks follow the model (1-6+25 / 7-21+26 / 22-24)", okb and len(blocks) == 26)
        for lv in ("1", "2", "3"):
            b = page.locator(f"{SCENE} [data-story2-level='{lv}']").first
            if not b.count():
                check(f"{tag} E8 level {lv} button exists", False)
                continue
            b.click()
            page.wait_for_timeout(700)
            bb = b.bounding_box()
            check(f"{tag} E8 level {lv} pressed, >= 44 px", b.get_attribute("aria-pressed") == "true" and bb["height"] >= 44)
            q = probe(page)
            check(f"{tag} E8 level {lv}: all 26 cords present", len(vis(q)) == 26, f"visible={len(vis(q))}")
            worst, spacing = max_lateral(page)
            check(f"{tag} E8 level {lv}: no cord leaves its lane", spacing > 0 and worst <= 0.25 * spacing,
                  f"worst={worst:.2f} spacing={spacing:.2f}")
        page.locator(f"{SCENE} [data-story2-level='1']").first.click()
        page.wait_for_timeout(600)

    # E4 - block cards: the numbers are the real sums, and picking a block brings its cords forward.
    st, lo, rs = model_sums(page, url)
    for key, want in (("st", st), ("lo", lo)):
        card = page.locator(f"{SCENE} button[data-block='{key}']").first
        got = re.sub(r"\s", "", card.inner_text()) if card.count() else ""
        check(f"{tag} E4 card {key} shows the block sum from the data ({want})", want is not None and str(want) in got, got[:40])
    card = page.locator(f"{SCENE} button[data-block='st']").first
    if card.count() and p is not None:
        before = {c["order"]: c for c in probe(page)["cords"]}
        card.click()
        page.wait_for_timeout(900)
        q = probe(page)
        after = {c["order"]: c for c in q["cords"]}
        # 29-nov: the stage may be the 2D khipu of the old chapter 1 (approved): a picked block is shown either by bringing
        # its cords forward (z, 3D) or by emphasizing them (emph flag in the probe, 2D); only that block, lanes kept.
        if all("emph" in after[o] for o in after):
            fwd = all(after[o]["emph"] for o in ST)
            still = not any(after[o]["emph"] for o in LO)
        else:
            fwd = all(abs(after[o]["z"] - before[o]["z"]) > 1 for o in ST)
            still = all(abs(after[o]["z"] - before[o]["z"]) < 1 for o in LO)
        lanes = all(abs(after[o]["lane"] - before[o]["lane"]) < 1e-6 for o in after)
        check(f"{tag} E4 picking the state block brings forward or emphasizes only its cords, lanes kept",
              q["picked"] == "st" and card.get_attribute("aria-pressed") == "true" and fwd and still and lanes)
        card.click()
        page.wait_for_timeout(500)

    # E15 - 29-nov: like the old chapter 1, levels 1 and 2 label every group under the khipu with its sum (S1 spatial
    # groups, S2 color runs), read here from the published fixture; the labels must be on screen.
    try:
        groups = json.loads(page.request.get(urljoin(url, "fixtures/QU1001.json")).text())["groups"]
    except Exception:  # noqa: BLE001
        groups = []
    set_data(page, True)  # round 2: the labels under the khipu are the data layer ("Ver datos" on)
    for lv, seg in (("1", "S1"), ("2", "S2")):
        b = page.locator(f"{SCENE} [data-story2-level='{lv}']").first
        if not b.count():
            continue
        b.click()
        page.wait_for_timeout(900)
        shown = page.evaluate("""(sel) => [...document.querySelectorAll(sel + ' [data-story-sum]')].filter(e => {
            const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
            return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && +cs.opacity > 0.2; }).map(e => e.textContent.replace(/\\s/g, ''))""", SCENE)
        want = [str(g["sum"]) for g in groups if g["seg"] == seg and g["sum"] is not None]
        ok = bool(want) and all(any(re.search(r"(?<!\d)" + w + r"(?!\d)", s) for s in shown) for w in want)
        check(f"{tag} E15 level {lv} labels each {seg} group with its sum under the khipu", ok, f"want={want} shown={shown[:8]}")
    page.locator(f"{SCENE} [data-story2-level='1']").first.click()
    page.wait_for_timeout(400)
    set_data(page, False)

    # E16 - round 2: with "Ver datos" off the khipu is only its image (no bars, sums or names stacked under it); on, they show.
    for lv in ("1", "2"):
        page.locator(f"{SCENE} [data-story2-level='{lv}']").first.click()
        page.wait_for_timeout(700)
        off = stage_labels(page)
        set_data(page, True)
        on = stage_labels(page)
        set_data(page, False)
        check(f"{tag} E16 level {lv}: 'Ver datos' off hides the labels under the khipu, on shows them",
              bool(off and on) and off["total"] > 0 and off["sums"] == 0 and off["layers"] == 0 and on["sums"] > 0
              and on["layers"] == on["total"], f"off={off} on={on}")
    page.locator(f"{SCENE} [data-story2-level='1']").first.click()
    page.wait_for_timeout(500)

    # E17 - round 2: touching a group of the khipu (and focusing it from the keyboard) lights it and writes its sum.
    def group_of(seg, order):
        return next((g for g in groups if g["seg"] == seg and g["from"] <= order <= g["to"]), None)

    def lit_ok(q, g):
        if not q or not q.get("group") or not g:
            return False
        lit = {c["order"] for c in q["cords"] if c.get("lit")}
        return q["group"]["sum"] == g["sum"] and lit == set(range(g["from"], g["to"] + 1))

    def stage_state():
        return page.evaluate("() => ({group: window.__chiqaqStage2.group, cords: window.__chiqaqStage2.cords()})")

    has_screen = page.evaluate("() => !!(window.__chiqaqStage2 && window.__chiqaqStage2.screen)")
    if not has_screen or not groups:
        check(f"{tag} E17 probe exposes screen() and group", False, f"screen={has_screen} groups={len(groups)}")
    else:
        for lv, seg, order in (("1", "S1", 8), ("2", "S2", 13)):
            page.locator(f"{SCENE} [data-story2-level='{lv}']").first.click()
            page.wait_for_timeout(700)
            page.locator(STAGE).first.scroll_into_view_if_needed()
            page.wait_for_timeout(300)
            pt = page.evaluate(f"() => window.__chiqaqStage2.screen({order})")
            page.mouse.click(pt["x"], pt["y"])
            page.wait_for_timeout(400)
            q = stage_state()
            g = group_of(seg, order)
            hint = text(page, f"{SCENE} .story2-hint")
            got = bool(g) and bool(re.search(r"(?<!\d)" + str(g["sum"]) + r"(?!\d)", hint))
            check(f"{tag} E17 level {lv}: touching cord {order} lights its {seg} group and the hint gives its sum ({g and g['sum']})",
                  lit_ok(q, g) and got, f"group={q.get('group')} hint={hint[:60]}")
        page.locator(f"{SCENE} [data-story2-level='1']").first.click()
        page.wait_for_timeout(600)
        page.locator(STAGE).first.focus()
        page.wait_for_timeout(200)
        page.keyboard.press("End")
        page.wait_for_timeout(300)
        q_end, hint_end = stage_state(), text(page, f"{SCENE} .story2-hint")
        page.keyboard.press("Home")
        page.wait_for_timeout(300)
        q_home, hint_home = stage_state(), text(page, f"{SCENE} .story2-hint")
        g_end, g_home = group_of("S1", 26), group_of("S1", 1)
        check(f"{tag} E17 keyboard: End / Home on the khipu light the last / first group and the hint gives each sum",
              lit_ok(q_end, g_end) and lit_ok(q_home, g_home) and str(g_end["sum"]) in hint_end and str(g_home["sum"]) in hint_home,
              f"end={q_end.get('group')} home={q_home.get('group')}")
        page.keyboard.press("Escape")
        page.wait_for_timeout(200)
        page.locator(f"{SCENE} [data-story2-level='1']").first.click()
        page.wait_for_timeout(400)

    # E18 - round 2: each block card says in one line what the block is (state / local), and its "i" gives the source.
    defs = {"es": {"st": re.compile(r"Estado inca", re.I), "lo": re.compile(r"comunidad", re.I)},
            "en": {"st": re.compile(r"Inca state", re.I), "lo": re.compile(r"community", re.I)}}
    for key in ("st", "lo"):
        d = page.locator(f"{SCENE} button[data-block='{key}'] .story2-card-def").first
        dtext = d.inner_text() if d.count() and d.is_visible() else ""
        ib = page.locator(f"{SCENE} .story2-cardwrap--{key} .story-src-i").first
        src_ok = False
        if ib.count():
            ib.click()
            page.wait_for_timeout(300)
            note = page.locator(f"{SCENE} #story2-note-{key}").first
            ntext = note.inner_text() if note.count() and note.is_visible() else ""
            src_ok = ("1549" in ntext and note.locator("a[href*='#g-bloques']").count() > 0
                      and note.locator("a[href*='PREREGISTRO']").count() > 0)
            ib.click()
            page.wait_for_timeout(200)
        check(f"{tag} E18 card {key} says what the block is in one line; its 'i' cites the glossary, 1549 and PREREGISTRO",
              bool(defs[lang][key].search(dtext)) and len(dtext.split()) <= 6 and src_ok, f"def={dtext!r} src={src_ok}")

    # E5 - source "i" on each card.
    srcs = page.locator(f"{SCENE} .story-src-i")
    check(f"{tag} E5 at least two source 'i' buttons", srcs.count() >= 2, f"n={srcs.count()}")
    if srcs.count():
        b = srcs.first
        bb = b.bounding_box()
        b.click()
        page.wait_for_timeout(300)
        opened = b.get_attribute("aria-expanded") == "true"
        link = page.locator(f"{SCENE} a[href*='PREREGISTRO']").first
        check(f"{tag} E5 'i' >= 44 px opens a note with a PREREGISTRO link",
              bool(bb) and bb["width"] >= 44 and bb["height"] >= 44 and opened and link.count() > 0 and link.is_visible())
        b.click()

    # E6 - the facts of the meaning panel, with the right decimal mark and the sources.
    mtext = text(page, f"{SCENE} .story-panel--meaning")
    diff = (st - lo) if (st is not None and lo is not None) else None
    check(f"{tag} E6 difference {diff} and its percentage", diff is not None and str(diff) in mtext and bool(PCT_RE[lang].search(mtext)))
    check(f"{tag} E6 approved title and the signature sentence", bool(TITLE_RE[lang].search(mtext)) and bool(SIGN_RE[lang].search(mtext)))
    lv3 = page.locator(f"{SCENE} [data-story2-level='3']").first
    if lv3.count() and rs is not None and not isinstance(rs, str):
        lv3.click()
        page.wait_for_timeout(600)
        check(f"{tag} E6 level 3 shows the residual sum {rs}", str(rs) in text(page, SCENE))
        page.locator(f"{SCENE} [data-story2-level='1']").first.click()
        page.wait_for_timeout(400)
    allsrc = page.locator(f"{SCENE} .story-src-i")
    oks = []
    for i in range(allsrc.count()):
        b = allsrc.nth(i)
        if not b.is_visible():
            continue
        b.click()
        page.wait_for_timeout(250)
        oks.append(b.get_attribute("aria-expanded") == "true" and page.locator(f"{SCENE} a[href]:visible").count() > 0)
        b.click()
        page.wait_for_timeout(150)
    check(f"{tag} E5 every source 'i' opens a linked note", len(oks) >= 2 and all(oks), str(oks))
    overlap = page.evaluate("""(sel) => { const els = [...document.querySelector(sel)?.querySelectorAll('button, a[href]') || []]
        .filter(e => { const cs = getComputedStyle(e); const r = e.getBoundingClientRect(); return cs.visibility !== 'hidden' && r.width > 0; });
      const bad = []; for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
        if (els[i].contains(els[j]) || els[j].contains(els[i])) continue;
        const a = els[i].getBoundingClientRect(), b = els[j].getBoundingClientRect();
        const inside = (p, q) => p.left <= q.left && p.right >= q.right && p.top <= q.top && p.bottom >= q.bottom;
        if (inside(a, b) || inside(b, a)) continue;  // a corner "i" placed inside its card is the approved design
        const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (ox > 4 && oy > 4) bad.push((els[i].textContent || '').trim().slice(0, 12) + '|' + (els[j].textContent || '').trim().slice(0, 12)); }
      return bad.slice(0, 4); }""", SCENE)
    check(f"{tag} E5 no two controls overlap (touch areas included)", overlap == [], str(overlap))
    check(f"{tag} E6 QU1001 named a modern reconstruction, Ordóñez cited",
          bool(RECON_RE[lang].search(mtext)) and "Ordóñez" in mtext)

    # E7 - "Ver datos" off by default and, when on, shows more data than before. 29-nov: with the 2D khipu of the old
    # chapter 1 (approved), the group sums are always on screen (E15), so this no longer requires zero sums when off; it
    # requires the toggle to add visible data (more [data-story-sum] / [data-story-data-layer] elements on screen).
    tg = page.locator(f"{SCENE} button[data-story-data]").first
    if tg.count():
        off = tg.get_attribute("aria-pressed") == "false"
        count_vis = lambda: page.evaluate("""(sel) => [...document.querySelectorAll(sel + ' [data-story-sum], ' + sel + ' [data-story-data-layer]')]
            .filter(e => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
              return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; }).length""", SCENE)  # noqa: E731
        vis_off = count_vis()
        tg.click()
        page.wait_for_timeout(500)
        vis_on = count_vis()
        check(f"{tag} E7 'Ver datos' off by default and adds visible data when on", off and vis_on > vis_off,
              f"off={off} visible {vis_off}->{vis_on}")
        tg.click()
        page.wait_for_timeout(300)
    else:
        check(f"{tag} E7 'Ver datos' toggle exists", False)

    # E9/E10 - zoom and the way on.
    z = [box(page, f"{SCENE} [data-story-zoom='{k}']") for k in ("in", "out", "reset")]
    check(f"{tag} E9 zoom buttons in scene 2 >= 44 px", all(b and b["width"] >= 44 and b["height"] >= 44 for b in z))
    nb = box(page, f"{SCENE} .story-next")
    check(f"{tag} E10 'next' button >= 44 px", bool(nb) and nb["height"] >= 44 and nb["width"] >= 44)

    # E11 - minimal, legible, clean.
    n = words(page, SCENE)
    check(f"{tag} E11 visible words in scene 2 <= {MAX_WORDS}", n <= MAX_WORDS, f"words={n}")
    set_data(page, True)  # round 2: the canvas labels are the data layer; they are measured while shown
    lp = page.evaluate("() => window.__chiqaqStage2 ? window.__chiqaqStage2.labelPx : null")
    set_data(page, False)
    check(f"{tag} E11 canvas labels >= 14 px", isinstance(lp, (int, float)) and lp >= 14, f"labelPx={lp}")
    st_ = small_text(page, SCENE)
    check(f"{tag} E11 no text below 16 px (14 mono)", st_ == [], str(st_))
    tg_ = small_targets(page, SCENE)
    check(f"{tag} E11 targets >= 44 px", tg_ == [], str(tg_))
    sw = page.evaluate("document.documentElement.scrollWidth")
    check(f"{tag} E11 no horizontal scroll", sw <= w, f"scrollWidth={sw}")
    ext = sorted({re.sub(r"^https?://([^/]+).*", r"\1", u) for u in reqs if u.startswith("http")
                  and not any(hh in u for hh in ALLOWED_HOSTS) and "localhost" not in u and "pages.dev" not in u})
    check(f"{tag} E11 no external requests", ext == [], str(ext))
    SHOTS.mkdir(parents=True, exist_ok=True)
    mark = len(logs)
    page.screenshot(path=str(SHOTS / f"{tag}.png"))
    errs = logs[:mark] + [m for m in logs[mark:] if "Refused to apply a stylesheet" not in m]
    check(f"{tag} E11 console errors = 0", errs == [], "; ".join(errs[:3]))
    page.context.close()


def run_transition(browser, url):
    """E12 - scrolling from scene 1 into scene 2 brings the cords in by stages 3 -> 9 -> 23 -> 26, never fewer, and every
    stage is shown while a stage canvas is at least half on screen; at 1440 and at 375."""
    for w, h in ((1440, 900), (375, 812)):
        page = new_page(browser, "es", w, h)
        page.goto(url, wait_until="load")
        page.wait_for_timeout(1500)
        top1 = page.evaluate("document.querySelector('section#scene-1')?.getBoundingClientRect().top + scrollY")
        top2 = page.evaluate("document.querySelector('section#scene-2')?.getBoundingClientRect().top + scrollY")
        if top1 is None or top2 is None:
            check(f"E12-{w} both scenes exist", False)
            page.context.close()
            continue
        seen, shown_on = [], set()
        for i in range(0, 25):
            page.evaluate(f"scrollTo(0, {top1 + (top2 - top1) * i / 24})")
            page.wait_for_timeout(300)
            pr = probe(page)
            n = len(vis(pr)) if pr else -1
            on = page.evaluate("""() => [...document.querySelectorAll('canvas[data-story-stage]')].some(c => {
              const r = c.getBoundingClientRect(); const v = Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
              return r.height > 0 && v / r.height >= 0.5; })""")
            seen.append(n)
            if on:
                shown_on.add(n)
        mono = all(b2 >= a2 for a2, b2 in zip(seen, seen[1:]))
        exact = set(seen) <= {3, 9, 23, 26}
        all_on = {3, 9, 23, 26} <= shown_on
        check(f"E12-{w} stages 3/9/23/26 in order, each seen with a stage canvas on screen",
              mono and exact and all_on and seen[-1] == 26, f"seen={seen} on-screen={sorted(shown_on)}")
        page.context.close()


def run_extra(browser, url):
    page = new_page(browser, "es", 1440, 900, dark=True)
    load(page, url, "es")
    lum = page.evaluate("""() => { const c = getComputedStyle(document.body).backgroundColor.match(/[0-9.]+/g).map(Number);
      return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255; }""")
    check("dark E13 scene 2 visible on a dark page, legible", lum < 0.35 and bool(box(page, SCENE))
          and small_text(page, SCENE) == [], f"lum={lum:.2f}")
    page.context.close()
    page = new_page(browser, "es", 1440, 900, reduced=True)
    load(page, url, "es")
    a = probe(page)
    page.wait_for_timeout(1200)
    b = probe(page)
    same = a and b and all(abs(x["x"] - y["x"]) < 1e-6 and abs(x["z"] - y["z"]) < 1e-6 for x, y in zip(a["cords"], b["cords"]))
    check("reduced E14 stage-2 is still with reduced motion", bool(same))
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
        run_transition(browser, url)
        run_extra(browser, url)
        browser.close()
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} checks passed")
    print("RESULT: PASS" if not failed else "RESULT: FAIL")
    return 0 if not failed else 1


if __name__ == "__main__":
    sys.exit(main())
