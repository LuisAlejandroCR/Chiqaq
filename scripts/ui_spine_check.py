#!/usr/bin/env python3
# ui_spine_check.py: fixed verifier of U4 (spine bugs A and B) against a URL. Playwright (Python) in ES and EN at 375 and 1440 px.
# A: over 20 scroll positions in every transition (#ch0 -> #ch1 ... #ch5 -> #search), the ink of the fixed spine canvas inside the rects of ALL visible
#    text of <main> (every text node, via Range.getClientRects; no selector list) stays under INK_TOL px per position. The page paints the spine
#    with no mask, so the ink has to leave the strand's path, not be erased afterwards.
# B: while chapter 3 enters, every thread of svg.threads lies inside the horizontal strip of its basket (all scroll positions, in flight and settled).
# Ends with "RESULT: PASS" or "RESULT: FAIL" (exit 1). It is not edited to make a criterion pass.
# Usage: python scripts/ui_spine_check.py --url https://ui-cierre.chiqaq.pages.dev [--browser chromium|firefox|webkit]
from __future__ import annotations

import argparse
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

SHOTS = Path(r"C:\Users\Unknown Booty\Documents\Projects\Claude\ui-shots\uiux\spine")
LOCALES = {"es": "es-PE", "en": "en-US"}
BREAKPOINTS = [(375, 812), (1440, 900)]
POSITIONS = 20
TOL = 0.75  # px of sub-pixel tolerance for the strip containment
INK_TOL = 500  # ink px allowed per position: anti-aliasing at the edge of a rect (a 3 px strand grazing a glyph box), never a strand across text
IDS = ["#ch0", "#ch1", "#ch2", "#ch3", "#ch4", "#ch5", "#search"]

results: list[tuple[str, bool, str]] = []


def check(name: str, ok: bool, detail: str = "") -> None:
    results.append((name, bool(ok), detail))
    print(f"{'PASS' if ok else 'FAIL'}  {name}" + (f"  ({detail})" if detail else ""), flush=True)


# every visible text of <main> as the reader sees it: one rect per text-node line, inside the viewport (no selector list)
TEXT_RECTS = """() => {
  const out = [];
  const w = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (!n.nodeValue.trim()) continue;
    const p = n.parentElement;
    if (!p || /^(SCRIPT|STYLE|TITLE|NOSCRIPT)$/.test(p.tagName)) continue;
    const cs = getComputedStyle(p);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    range.selectNodeContents(n);
    for (const r of range.getClientRects()) {
      if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight) continue;
      out.push({ l: r.left, r: r.right, t: r.top, b: r.bottom });
    }
  }
  return out;
}"""

# ink (alpha > 24) of the spine canvas inside each rect; null when the page has no spine canvas (reduced motion)
INK = """(rects) => {
  const c = document.querySelector('canvas.spine');
  if (!c || getComputedStyle(c).display === 'none') return null;
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  const k = c.width / innerWidth;
  return rects.map((q) => {
    const x0 = Math.max(0, Math.floor(q.l * k)), x1 = Math.min(c.width, Math.ceil(q.r * k));
    const y0 = Math.max(0, Math.floor(q.t * k)), y1 = Math.min(c.height, Math.ceil(q.b * k));
    let n = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (d[(y * c.width + x) * 4 + 3] > 24) n++;
    return n;
  });
}"""

# every thread against the strip of its basket; the owner comes from data-basket, else from the order and the final counts
THREADS = """() => {
  const svg = document.querySelector('svg.threads');
  const boxes = [...document.querySelectorAll('.basket')].map((b) => b.getBoundingClientRect());
  const counts = [...document.querySelectorAll('.basket .count')].map((c) => Number(c.dataset.final ?? c.textContent.replace(/\\D/g, '')));
  const gs = [...svg.querySelectorAll('g')];
  const owner = [];
  gs.forEach((g, i) => {
    if (g.dataset.basket !== undefined) { owner.push(Number(g.dataset.basket)); return; }
    let acc = 0, o = -1;
    counts.forEach((n, bi) => { if (o < 0 && i < acc + n) o = bi; acc += n; });
    owner.push(o);
  });
  let bad = 0, worst = 0, unmapped = 0;
  gs.forEach((g, i) => {
    const q = g.getBoundingClientRect();
    const b = boxes[owner[i]];
    if (!b) { unmapped++; return; }
    const out = Math.max(b.left - q.left, q.right - b.right, 0);
    if (out > %TOL%) { bad++; worst = Math.max(worst, out); }
  });
  return { n: gs.length, bad, worst: Math.round(worst), unmapped, counts };
}""".replace("%TOL%", str(TOL))


def new_page(browser, lang: str, w: int, h: int, logs: list[str], reduced: bool = False):
    ctx = browser.new_context(
        viewport={"width": w, "height": h}, locale=LOCALES[lang], reduced_motion="reduce" if reduced else "no-preference"
    )
    page = ctx.new_page()
    page.on("console", lambda m: logs.append(f"{m.type}: {m.text}")
        if m.type in ("error", "warning") and "willReadFrequently" not in m.text  # that warning comes from this verifier's own pixel readback
        else None)
    page.on("pageerror", lambda e: logs.append(f"pageerror: {e}"))
    page.goto(page_url[0], wait_until="load")
    page.wait_for_selector("#ch5 h2", timeout=20000)
    page.wait_for_timeout(1200)
    return ctx, page


page_url = [""]


def goto_y(page, y: float, wait: int = 450) -> None:
    page.evaluate("(y) => window.scrollTo({ top: y, behavior: 'instant' })", y)
    page.wait_for_timeout(wait)
    # the spine paints in requestAnimationFrame: read the canvas only after the frames of this scroll position have run
    page.evaluate("() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))))")


def top_of(page, sel: str) -> float:
    return page.evaluate("(s) => document.querySelector(s).getBoundingClientRect().top + scrollY", sel)


def check_a(browser, lang: str, w: int, h: int, reduced: bool, mode: str = "") -> None:
    logs: list[str] = []
    ctx, page = new_page(browser, lang, w, h, logs, reduced)
    if mode == "extra":  # "More explanation" switched on: the [data-extra] layers appear and the chapters grow
        page.evaluate("() => document.querySelector('[data-extra-toggle]').click()")
        page.wait_for_timeout(700)
    elif mode == "details":  # every <details> of the page opened
        page.evaluate("() => document.querySelectorAll('main details').forEach((d) => { d.open = true; })")
        page.wait_for_timeout(700)
    tag = f"A {lang} {w}px{' reduced' if reduced else ''}{' ' + mode if mode else ''}"
    seen_any = False
    for a_id, b_id in zip(IDS, IDS[1:]):
        ya, yb = top_of(page, a_id), top_of(page, b_id)
        worst, at, painted = 0, -1, 0
        for i in range(POSITIONS):
            goto_y(page, ya + (yb - ya) * i / (POSITIONS - 1), 300)
            rects = page.evaluate(TEXT_RECTS)
            ink = page.evaluate(INK, rects)
            if ink is None:
                continue
            painted += 1
            n = sum(ink)
            if n > worst:
                worst, at = n, i
        seen_any = seen_any or painted > 0
        name = f"{tag} {a_id}->{b_id}"
        if reduced:
            check(f"{name}: no spine canvas painted", painted == 0, f"{painted} positions with a canvas")
        else:
            if worst > INK_TOL:
                SHOTS.mkdir(parents=True, exist_ok=True)
                goto_y(page, ya + (yb - ya) * at / (POSITIONS - 1), 300)
                page.screenshot(path=str(SHOTS / f"A-{lang}-{w}-{a_id[1:]}-{at}.png"))
            check(f"{name}: spine ink on text <= {INK_TOL}px over {POSITIONS} positions", painted == POSITIONS and worst <= INK_TOL,
                  f"worst {worst}px at position {at}" if worst > INK_TOL else f"{painted} positions read, worst {worst}px")
    check(f"{tag}: console errors = 0", not logs, "; ".join(logs[:2]))
    try:
        ctx.close()
    except Exception:  # teardown only: the Firefox driver can fail while closing a context after the checks ran
        pass


def check_b(browser, lang: str, w: int, h: int, reduced: bool) -> None:
    logs: list[str] = []
    ctx, page = new_page(browser, lang, w, h, logs, reduced)
    # from "the band is just entering and the baskets are still below the fold" to "the band is high on the screen"
    steps = 14
    worst_bad, worst_at, worst_px, n_threads, unmapped = 0, -1, 0, 0, 0
    for i in range(steps):
        top = (h - 150) - ((h - 150) - 120) * i / (steps - 1)
        y = top_of(page, "svg.threads") - top
        goto_y(page, y, 350)
        r = page.evaluate(THREADS)
        n_threads, unmapped = r["n"], max(unmapped, r["unmapped"])
        if r["bad"] > worst_bad:
            worst_bad, worst_at, worst_px = r["bad"], i, r["worst"]
            SHOTS.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=str(SHOTS / f"B-{lang}-{w}-{i}.png"))
    page.wait_for_timeout(2500)  # settled
    r = page.evaluate(THREADS)
    tag = f"B {lang} {w}px{' reduced' if reduced else ''}"
    check(f"{tag}: {n_threads} threads, each inside the strip of its basket at {steps} positions",
          n_threads > 0 and unmapped == 0 and worst_bad == 0,
          f"{worst_bad} threads outside at position {worst_at}, up to {worst_px}px" if worst_bad else f"counts {r['counts']}")
    check(f"{tag}: settled, every thread inside its basket strip", r["n"] > 0 and r["bad"] == 0, f"{r['bad']} outside, up to {r['worst']}px")
    check(f"{tag}: console errors = 0", not logs, "; ".join(logs[:2]))
    try:
        ctx.close()
    except Exception:  # teardown only: the Firefox driver can fail while closing a context after the checks ran
        pass


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", required=True)
    ap.add_argument("--browser", default="chromium", choices=["chromium", "firefox", "webkit"])
    a = ap.parse_args()
    page_url[0] = a.url.rstrip("/") + "/"
    with sync_playwright() as p:
        browser = getattr(p, a.browser).launch()
        for lang in ("es", "en"):
            for w, h in BREAKPOINTS:
                for fn in (check_a, check_b):
                    try:
                        fn(browser, lang, w, h, False)
                    except Exception as e:  # a crash is a failure, never a silent skip
                        check(f"{fn.__name__} {lang} {w} crashed", False, f"{type(e).__name__}: {str(e)[:160]}")
        for mode in ("extra", "details"):  # the page after the layout changed: more text (extra), taller blocks (details)
            for w, h in BREAKPOINTS:
                try:
                    check_a(browser, "es", w, h, False, mode)
                except Exception as e:
                    check(f"check_a {mode} {w} crashed", False, f"{type(e).__name__}: {str(e)[:160]}")
        for fn in (check_a, check_b):  # reduced motion: static and correct
            try:
                fn(browser, "es", 1440, 900, True)
            except Exception as e:
                check(f"{fn.__name__} reduced crashed", False, f"{type(e).__name__}: {str(e)[:160]}")
        browser.close()
    bad = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(bad)} passed, {len(bad)} failed")
    print("RESULT: PASS" if not bad else "RESULT: FAIL")
    return 0 if not bad else 1


if __name__ == "__main__":
    sys.exit(main())
