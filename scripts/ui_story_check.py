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
      return {level: s.level, yaw: s.yaw, pitch: s.pitch, selected: s.selected, cords: s.cords()}; }""")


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
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n = 0, node;
      while ((node = w.nextNode())) { const e = node.parentElement; if (!e) continue;
        if (e.closest('canvas,[hidden],[aria-hidden="true"],.sr-only')) continue;
        const cs = getComputedStyle(e); const r = e.getBoundingClientRect();
        if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0 || r.width === 0 || r.height === 0) continue;
        n += node.textContent.split(/\\s+/).filter(Boolean).length; }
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

    # S3 - the guide is there and stays there.
    check(f"{tag} S3 guide visible", bool(box(page, f"{SCENE} .story-guide img")) and
          len(text(page, f"{SCENE} .story-guide .story-bubble").strip()) > 10)
    toggles = page.locator("button[aria-pressed]").filter(has_text=re.compile(r"explicaci|explanation", re.I))
    if toggles.count():
        toggles.first.click()
        page.wait_for_timeout(300)
        g1 = bool(box(page, f"{SCENE} .story-guide img"))
        toggles.first.click()
        page.wait_for_timeout(300)
        g2 = bool(box(page, f"{SCENE} .story-guide img"))
        check(f"{tag} S3 guide survives the explanation toggle both ways", g1 and g2)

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
    path = page.locator(f"{SCENE} .story-path > li")
    check(f"{tag} S6 five-step path, first current", path.count() == 5 and path.nth(0).get_attribute("aria-current") == "step")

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

    # S9 - minimal and legible.
    words = visible_words(page, SCENE)
    check(f"{tag} S9 visible words in scene 1 <= {MAX_WORDS}", words <= MAX_WORDS, f"words={words}")
    check(f"{tag} S9 no text below 16 px (14 mono)", small_text(page, SCENE) == [], str(small_text(page, SCENE)))
    check(f"{tag} S9 targets >= 44 px", small_targets(page, SCENE) == [], str(small_targets(page, SCENE)))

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
        run_reduced(browser, a.url)
        browser.close()
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} checks passed")
    print("RESULT: PASS" if not failed else "RESULT: FAIL")
    return 0 if not failed else 1


if __name__ == "__main__":
    sys.exit(main())
