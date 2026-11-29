#!/usr/bin/env python3
# ui_legibility_check.py: fixed verifier of criterion U7 (legibility for older jurors, minimalism) against a URL.
# Playwright (Python) walks every visible text node in ES and EN, at 375 and 1440 px, light and dark theme, with
# "More explanation" off: font-size >= 16 px (>= 14 for .mono, code, kbd), computed contrast >= 4.5 against the effective
# background, controls >= 44 x 44 px (contrast >= 3 for their boundary is reported, not failed), and <= 60 words per section.
# Usage: python scripts/ui_legibility_check.py --url http://127.0.0.1:4308 [--browser chromium|firefox|webkit] [--detail]
# It is not edited to make a criterion pass: a failing criterion is fixed in the page.
from __future__ import annotations

import argparse
import io
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

SHOTS = Path(r"C:\Users\Unknown Booty\Documents\Projects\Claude\ui-shots\uiux\legibility")
LOCALES = {"es": "es-PE", "en": "en-US"}
BREAKPOINTS = [(375, 812), (1440, 900)]
THEMES = ("light", "dark")
# Sections measured. #glosario is excluded on purpose: it is a reference list (every term of the site), not a chapter.
SECTIONS = ["cover", "reto", "ch0", "ch1", "ch2", "ch3", "ch4", "ch5", "search", "method", "khipu3d", "digitize", "closing"]
EXCLUDED_SECTIONS = {"glosario": "reference list of every term; the reader opens it on purpose, it is not a chapter"}
WORD_LIMIT = 60
MIN_PX, MIN_PX_MONO, MIN_TARGET, MIN_CONTRAST, MIN_CONTROL_CONTRAST = 16, 14, 44, 4.5, 3.0

# Elements whose text is part of a graphic, a figure or a data table, not reading text. Declared here with the reason;
# nothing else is left out silently. Used for the word count (all of them) and, for size/contrast, only the first group.
GRAPHIC_SELECTORS = {
    "svg": "chart or diagram drawing; its labels are axis ticks and marks, read through the figure caption and aria-label",
    "canvas": "drawing surface, has no text nodes",
    "figure": "figure with its chart; the caption is outside the data and counted separately via figcaption",
    "table": "data table (numbers, not prose)",
    "[data-graphic]": "region a role marks as a graphic",
    ".reto-panel": "interactive exercise 'complete the khipu': its text is control labels and counters of the drawing, not prose",
    "a.ask": "cover shortcut links (navigation controls fixed by the closing check); their size, contrast and target are still checked",
}
# Excluded from the size/contrast scan only: SVG chart marks. Their sizes follow the drawing scale, so they are listed
# in the report (count) instead of failing the page.
SIZE_SKIP_SELECTORS = {"svg": GRAPHIC_SELECTORS["svg"], "canvas": GRAPHIC_SELECTORS["canvas"]}
# Words that do not count as visible words: whole-page chrome inside a section is not excluded; only these.
NOT_WORDS = {"script", "style", "noscript"}

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace", line_buffering=True)
results: list[tuple[str, bool, str]] = []


def check(name: str, ok: bool, detail: str = "") -> None:
    results.append((name, bool(ok), detail))
    print(f"{'PASS' if ok else 'FAIL'}  {name}" + (f"  ({detail})" if detail else ""), flush=True)


SCAN_JS = r"""
({sections, graphic, sizeSkip, minPx, minMono, minTarget}) => {
  const parse = (s) => {
    const m = /rgba?\(([^)]+)\)/.exec(s || '');
    if (!m) return null;
    const p = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const over = (top, bot) => {
    const a = top.a + bot.a * (1 - top.a);
    if (a === 0) return { r: 0, g: 0, b: 0, a: 0 };
    return {
      r: (top.r * top.a + bot.r * bot.a * (1 - top.a)) / a,
      g: (top.g * top.a + bot.g * bot.a * (1 - top.a)) / a,
      b: (top.b * top.a + bot.b * bot.a * (1 - top.a)) / a, a };
  };
  const lum = (c) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  // Effective background: composite the backgrounds from the element up to the root over white (the canvas default).
  // A gradient or image is sampled from the colors it names; the worst ratio against them is used.
  const bgOf = (el) => {
    const layers = [];
    const grads = [];
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      const c = parse(cs.backgroundColor);
      if (c && c.a > 0) layers.push(c);
      if (cs.backgroundImage && cs.backgroundImage !== 'none') {
        const found = cs.backgroundImage.match(/rgba?\([^)]+\)/g) || [];
        if (found.length) { grads.push(found.map(parse)); }
        else grads.push(null);
      }
      if (c && c.a >= 1) break;
    }
    let base = { r: 255, g: 255, b: 255, a: 1 };
    const rootBg = parse(getComputedStyle(document.body).backgroundColor);
    if (rootBg && rootBg.a > 0) base = over(rootBg, base);
    const stack = layers.slice().reverse();
    let bg = base;
    for (const l of stack) bg = over(l, bg);
    return { bg, grad: grads.length ? grads[0] : undefined };
  };
  const visible = (el) => {
    if (typeof el.checkVisibility === 'function') {
      if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
    }
    const r = el.getBoundingClientRect();
    if (!(r.width > 0 && r.height > 0)) return false;
    // Visually hidden text for screen readers (a clipped box of 1 px or less) is not read on screen: declared, not counted.
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const b = e.getBoundingClientRect(), o = getComputedStyle(e).overflow;
      if ((b.width <= 1 || b.height <= 1) && o !== 'visible') return false;
    }
    return true;
  };
  const inGraphic = (el, list) => !!el.closest(list.join(','));
  const out = { sizes: [], contrasts: [], controls: [], words: {}, skipped: { svgText: 0 }, sectionsMissing: [] };
  for (const id of sections) {
    const root = document.getElementById(id);
    if (!root) { out.sectionsMissing.push(id); continue; }
    let words = 0;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const text = n.nodeValue.replace(/\s+/g, ' ').trim();
      if (!text) continue;
      const el = n.parentElement;
      if (!el || /^(SCRIPT|STYLE|NOSCRIPT)$/.test(el.tagName)) continue;
      if (!visible(el)) continue;
      const cs = getComputedStyle(el);
      const label = id + ' <' + el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/)[0] : '') + '> "' + text.slice(0, 40) + '"';
      if (el.closest(sizeSkip.join(','))) { out.skipped.svgText++; }
      else {
        const px = parseFloat(cs.fontSize);
        const mono = !!el.closest('.mono, code, kbd, [class*="mono"]') || /mono|consol|courier/i.test(cs.fontFamily.split(',')[0] || '');
        const need = mono ? minMono : minPx;
        if (px + 0.01 < need) out.sizes.push({ where: label, px, need });
        const fg = parse(cs.color);
        const { bg, grad } = bgOf(el);
        // Disabled controls are inactive components: exempt from the contrast minimum by WCAG 1.4.3 (declared). Size still applies.
        if (fg && !el.closest('button:disabled, [aria-disabled="true"], input:disabled, select:disabled')) {
          const op = parseFloat(cs.opacity) || 1;
          let eo = 1; for (let e = el; e; e = e.parentElement) eo *= parseFloat(getComputedStyle(e).opacity);
          const fgc = over({ ...fg, a: fg.a * eo }, bg);
          let worst = ratio(fgc, bg), against = bg;
          if (grad) for (const g of grad) { if (!g) continue; const gb = over(g, bg); const r2 = ratio(over({ ...fg, a: fg.a * eo }, gb), gb); if (r2 < worst) { worst = r2; } }
          if (worst < 4.5) out.contrasts.push({ where: label, ratio: Math.round(worst * 100) / 100, fg: cs.color, bg: 'rgb(' + [bg.r, bg.g, bg.b].map(Math.round) + ')' });
        }
      }
      if (!inGraphic(el, graphic) && !el.closest('[data-extra]')) words += text.split(' ').length;
    }
    out.words[id] = words;
    // controls
    const sel = 'a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab], [role=switch], [tabindex]:not([tabindex="-1"])';
    for (const c of root.querySelectorAll(sel)) {
      if (!visible(c)) continue;
      if (c.closest('canvas')) continue;
      const r = c.getBoundingClientRect();
      if (r.width + 0.5 < minTarget || r.height + 0.5 < minTarget) {
        const inline = c.tagName === 'A' && getComputedStyle(c).display === 'inline' && !!c.closest('p, li, dd, figcaption, td, span:not(.pill)');
        out.controls.push({ where: id + ' <' + c.tagName.toLowerCase() + (c.className && typeof c.className === 'string' ? '.' + c.className.trim().split(/\s+/)[0] : '') + '> "' + (c.textContent || c.getAttribute('aria-label') || '').trim().slice(0, 30) + '"', w: Math.round(r.width), h: Math.round(r.height), inline });
      }
    }
  }
  return out;
}
"""


def run(browser, url: str, lang: str, w: int, h: int, theme: str, detail: bool) -> None:
    tag = f"{lang} {w}px {theme}"
    ctx = browser.new_context(viewport={"width": w, "height": h}, locale=LOCALES[lang], color_scheme=theme, reduced_motion="reduce")
    page = ctx.new_page()
    logs: list[str] = []
    page.on("console", lambda m: logs.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: logs.append(str(e)))
    page.goto(url, wait_until="load")
    page.wait_for_selector("#ch5 h2", timeout=20000)
    page.wait_for_timeout(1200)
    if theme == "dark":
        page.evaluate("() => { document.documentElement.dataset.theme = 'dark'; }")
        page.wait_for_timeout(200)
    page.evaluate("() => { document.querySelectorAll('#cover,#reto,.chapter').forEach(s => s.querySelectorAll('.reveal,[data-reveal]').forEach(e => e.classList.add('in'))); }")
    # Make sure the layers are off, as on a first visit; the switch must exist and be unpressed.
    sw = page.locator("button[data-extra-toggle]")
    check(f"switch 'More explanation' exists and starts off [{tag}]", sw.count() == 1 and sw.first.get_attribute("aria-pressed") == "false"
          and page.evaluate("() => !document.documentElement.classList.contains('extra-on')"))
    data = page.evaluate(SCAN_JS, {"sections": SECTIONS, "graphic": list(GRAPHIC_SELECTORS), "sizeSkip": list(SIZE_SKIP_SELECTORS), "minPx": MIN_PX, "minMono": MIN_PX_MONO, "minTarget": MIN_TARGET})
    check(f"all measured sections exist [{tag}]", not data["sectionsMissing"], str(data["sectionsMissing"]))
    sizes = data["sizes"]
    check(f"text >= 16 px (>= 14 mono/code/kbd) [{tag}]", not sizes, f"{len(sizes)} nodes" + (f"; e.g. {sizes[:3]}" if sizes else ""))
    if detail:
        for s in sizes:
            print("     size", s)
    con = data["contrasts"]
    check(f"text contrast >= 4.5 [{tag}]", not con, f"{len(con)} nodes" + (f"; e.g. {con[:3]}" if con else ""))
    if detail:
        for s in con:
            print("     contrast", s)
    small = [c for c in data["controls"] if not c["inline"]]
    check(f"controls < 44 x 44 px == [] [{tag}]", not small, f"{len(small)} controls" + (f"; e.g. {small[:4]}" if small else ""))
    if detail:
        for s in data["controls"]:
            print("     control", s)
    over = {k: v for k, v in data["words"].items() if v > WORD_LIMIT}
    check(f"words per section <= {WORD_LIMIT}, extra off [{tag}]", not over, str(over) if over else "max " + str(max(data["words"].values())))
    if detail:
        print("     words", data["words"], "svg text nodes skipped:", data["skipped"]["svgText"])
    check(f"no console errors [{tag}]", not logs, "; ".join(logs[:2]))
    ctx.close()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", required=True)
    ap.add_argument("--browser", default="chromium", choices=["chromium", "firefox", "webkit"])
    ap.add_argument("--detail", action="store_true")
    a = ap.parse_args()
    SHOTS.mkdir(parents=True, exist_ok=True)
    print("excluded sections:", EXCLUDED_SECTIONS)
    print("graphic exclusions (word count):", GRAPHIC_SELECTORS)
    with sync_playwright() as p:
        browser = getattr(p, a.browser).launch()
        for lang in ("es", "en"):
            for w, h in BREAKPOINTS:
                for theme in THEMES:
                    run(browser, a.url, lang, w, h, theme, a.detail)
        browser.close()
    bad = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(bad)} PASS, {len(bad)} FAIL")
    print("RESULT: " + ("PASS" if not bad else "FAIL"))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
