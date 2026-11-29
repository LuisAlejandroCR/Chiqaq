#!/usr/bin/env python3
# ui_levels_check.py: fixed verifier of criterion U14 (each stretch of the page says which challenge level it addresses).
# Playwright (Python) drives the page in ES and EN at 375 and 1440 px; it ends with "RESULT: PASS" or "RESULT: FAIL" (exit 1).
# Usage: python scripts/ui_levels_check.py --url http://localhost:4307 [--browser chromium|firefox|webkit]
# It is not edited to make a criterion pass: a failing criterion is fixed in the page.
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

SHOTS = Path(r"C:\Users\Unknown Booty\Documents\Projects\Claude\ui-shots\uiux\levels")
LOCALES = {"es": "es-PE", "en": "en-US"}
BREAKPOINTS = [(375, 812), (1440, 900)]
ORDER = ["III", "II", "I"]  # order on the page while scrolling down
IDS = {"III": "nivel-iii", "II": "nivel-ii", "I": "nivel-i"}
# the band comes right before this element
BEFORE = {"III": "reto", "II": "ch5", "I": "search"}
NAMES = {
    "es": {"III": "Nivel III · Validación", "II": "Nivel II · Ranking", "I": "Nivel I · Buscador visual"},
    "en": {"III": "Level III · Validation", "II": "Level II · Ranking", "I": "Level I · Visual finder"},
}
REACH = {
    "es": {"III": "demasiado permisiva", "II": "ninguno sobrevive a BH"},
    "en": {"III": "too permissive", "II": "none survives BH"},
}
COLAB = {
    "es": ("Correr la validación en Colab", "disponible cuando el repositorio sea público", "hallazgos aquí", "Ver el .ipynb en GitHub"),
    "en": ("Run the validation in Colab", "available once the repository is public", "findings here", "View the .ipynb on GitHub"),
}
STOP_LEVEL = ["III", "III", "III", "III", "III", "II"]  # chapters 0-4 are level III, chapter 5 is level II
MAX_WORDS = 30

results: list[tuple[str, bool, str]] = []


def check(name: str, ok: bool, detail: str = "") -> None:
    results.append((name, bool(ok), detail))
    print(f"{'PASS' if ok else 'FAIL'}  {name}" + (f"  ({detail})" if detail else ""), flush=True)


def norm(s: str) -> str:
    return re.sub(r"\s+", " ", (s or "").replace("\u00a0", " ")).strip()


def load(browser, url: str, lang: str, w: int, h: int, logs: list[str], theme: str = "light"):
    ctx = browser.new_context(viewport={"width": w, "height": h}, locale=LOCALES[lang], color_scheme=theme)
    page = ctx.new_page()
    page.on("console", lambda m: logs.append(f"{m.type}: {m.text}") if m.type in ("error", "warning") else None)
    page.on("pageerror", lambda e: logs.append(f"pageerror: {e}"))
    page.goto(url, wait_until="load")
    page.wait_for_selector("#ch5 h2", timeout=20000)
    page.wait_for_timeout(1200)
    return ctx, page


JS_BANDS = """() => [...document.querySelectorAll('[data-level-band]')].map(b => {
  const r = b.getBoundingClientRect();
  return {level: b.getAttribute('data-level-band'), id: b.id, text: b.innerText, role: b.getAttribute('role'),
          top: r.top + window.scrollY, h: r.height, next: b.nextElementSibling ? b.nextElementSibling.id : null,
          heads: b.querySelectorAll('h1,h2,h3,h4,h5,h6').length};
})"""

JS_CONTRAST = """(sel) => {
  const parse = (c) => { const m = c.match(/rgba?\\(([^)]+)\\)/); if (!m) return null; const p = m[1].split(/[,\\s/]+/).filter(Boolean).map(Number); return {r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1}; };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const bg = (e) => { let acc = {r: 0, g: 0, b: 0}, layers = []; for (let n = e; n; n = n.parentElement) { const c = parse(getComputedStyle(n).backgroundColor); if (c && c.a > 0) { layers.push(c); if (c.a >= 1) break; } }
    let base = layers.length && layers[layers.length - 1].a >= 1 ? layers.pop() : {r: 255, g: 255, b: 255, a: 1};
    while (layers.length) { const c = layers.pop(); base = {r: c.r * c.a + base.r * (1 - c.a), g: c.g * c.a + base.g * (1 - c.a), b: c.b * c.a + base.b * (1 - c.a), a: 1}; } return base; };
  const out = [];
  document.querySelectorAll(sel + ' *').forEach((e) => { if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return;
    const fg = parse(getComputedStyle(e).color); const b = bg(e); const l1 = lum(fg), l2 = lum(b); out.push((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)); });
  return out;
}"""

JS_STOPS = """() => [...document.querySelectorAll('.progress .stop')].map(s => ({level: s.getAttribute('data-level'), aria: s.getAttribute('aria-label') || ''}))"""

JS_CARDS = """() => [...document.querySelectorAll('[data-level-card]')].map(a => ({level: a.getAttribute('data-level-card'), href: a.getAttribute('href') || '', top: a.getBoundingClientRect().top + window.scrollY, left: a.getBoundingClientRect().left}))"""


def run_case(browser, url: str, lang: str, w: int, h: int, shots_dir: Path) -> None:
    tag = f"{lang} {w}"
    logs: list[str] = []
    ctx, page = load(browser, url, lang, w, h, logs)
    bands = page.evaluate(JS_BANDS)
    got = [b["level"] for b in bands]
    check(f"{tag} three separators in order III, II, I", got == ORDER, str(got))
    check(f"{tag} separator ids", [b["id"] for b in bands] == [IDS[x] for x in ORDER], str([b["id"] for b in bands]))
    tops = [b["top"] for b in bands]
    check(f"{tag} separators appear in descending page order", tops == sorted(tops) and len(set(tops)) == len(tops), str(tops))
    for b in bands:
        lv = b["level"]
        check(f"{tag} {lv} is placed right before #{BEFORE[lv]}", b["next"] == BEFORE[lv], str(b["next"]))
        text = norm(b["text"])
        check(f"{tag} {lv} names the level", NAMES[lang][lv] in text, text[:60])
        words = len(text.split())
        check(f"{tag} {lv} has 5..{MAX_WORDS} words", 5 <= words <= MAX_WORDS, str(words))
        if lv in REACH[lang]:
            check(f"{tag} {lv} says how far it got", REACH[lang][lv].lower() in text.lower(), text[-70:])
        else:
            check(f"{tag} {lv} says what it offers", "khipu" in text.lower(), text[-70:])
        check(f"{tag} {lv} is role=note and adds no heading (keeps the h1/h2 order)", b["role"] == "note" and b["heads"] == 0, f"role={b['role']} heads={b['heads']}")
    # U15 with COLAB_ENABLED=false: text plus note right after #ch4, no link to the notebook; level III separator says where the code is
    blk = page.evaluate("() => { const b = document.querySelector('[data-colab]'); if (!b) return null; return {text: b.innerText, prev: b.previousElementSibling ? b.previousElementSibling.id : null, links: b.querySelectorAll('a[href]').length}; }")
    check(f"{tag} Colab block exists right after #ch4", bool(blk) and blk["prev"] == "ch4", str(blk and blk["prev"]))
    if blk:
        check(f"{tag} Colab block has the text and the not-yet-public note", COLAB[lang][0].lower() in norm(blk["text"]).lower() and COLAB[lang][1] in norm(blk["text"]).lower(), norm(blk["text"])[:90])
        check(f"{tag} Colab block also shows the secondary .ipynb text", COLAB[lang][3].lower() in norm(blk["text"]).lower(), norm(blk["text"])[:120])
        check(f"{tag} Colab block has no link while disabled", blk["links"] == 0, str(blk["links"]))
    check(f"{tag} no a[href] to the notebook in the page body", page.evaluate("() => [...document.querySelectorAll('main a[href]')].filter(a => /colab\.research|\.ipynb/.test(a.href)).filter(a => !a.closest('#method')).length") == 0)
    iii = next((norm(b["text"]).lower() for b in bands if b["level"] == "III"), "")
    check(f"{tag} III separator points to the notebook", "notebook" in iii and COLAB[lang][2] in iii, iii[-60:])
    # scroll to the start of each stretch: the label must be inside the viewport and below the fixed header
    for b in bands:
        lv = b["level"]
        page.evaluate("(id) => { document.documentElement.style.scrollBehavior = 'auto'; location.hash = ''; location.hash = '#' + id; }", IDS[lv])
        page.wait_for_timeout(500)
        r = page.evaluate("(id) => { const e = document.getElementById(id).getBoundingClientRect(); const t = document.getElementById('top').getBoundingClientRect(); return {top: e.top, bottom: e.bottom, vh: innerHeight, headerBottom: t.bottom}; }", IDS[lv])
        ok = r["top"] >= r["headerBottom"] - 1 and r["bottom"] <= r["vh"] + 1
        check(f"{tag} {lv} label is in the viewport after scrolling to it", ok, str({k: round(v) for k, v in r.items()}))
        if w == 375 or lv == "III":
            shots_dir.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=str(shots_dir / f"{lang}-{w}-{lv}.png"))
    # no horizontal overflow
    check(f"{tag} no horizontal scroll", page.evaluate("() => document.documentElement.scrollWidth <= innerWidth + 1"))
    # progress bar stops
    stops = page.evaluate(JS_STOPS)
    check(f"{tag} 6 progress stops", len(stops) == 6, str(len(stops)))
    check(f"{tag} each stop has data-level III/II", [s["level"] for s in stops] == STOP_LEVEL, str([s["level"] for s in stops]))
    check(f"{tag} each stop's aria-label names its level", len(stops) == 6 and all(s["level"] in NAMES[lang] and NAMES[lang][s["level"]] in s["aria"] for s in stops), str([s["aria"] for s in stops][:1]))
    # contrast of the text of every separator (both themes)
    for theme in ("light", "dark"):
        ctx2, p2 = load(browser, url, lang, w, h, [], theme)
        for lv in ORDER:
            ratios = p2.evaluate(JS_CONTRAST, f"#{IDS[lv]}")
            check(f"{tag} {theme} {lv} text contrast >= 4.5", bool(ratios) and min(ratios) >= 4.5, f"min={min(ratios):.2f}" if ratios else "no text")
        ctx2.close()
    # cover cards (depend on the onboarding role: declared if they do not exist yet)
    cards = page.evaluate(JS_CARDS)
    check(f"{tag} cover cards exist (data-level-card)", len(cards) == 3, f"{len(cards)} found")
    if len(cards) == 3:
        order_on_page = [c["level"] for c in sorted(cards, key=lambda c: (round(c["top"]), c["left"]))]
        check(f"{tag} cards in order III, II, I", order_on_page == ORDER, str(order_on_page))
        check(f"{tag} cards link to #nivel-iii, #nivel-ii, #nivel-i", [c["href"] for c in sorted(cards, key=lambda c: ORDER.index(c["level"]))] == ["#" + IDS[x] for x in ORDER], str([c["href"] for c in cards]))
        ids_exist = all(page.evaluate("(h) => !!document.getElementById(h.slice(1))", c["href"]) for c in cards)
        check(f"{tag} card links point to existing ids", ids_exist)
    check(f"{tag} console clean", not logs, str(logs[:2]))
    ctx.close()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", required=True)
    ap.add_argument("--browser", default="chromium", choices=["chromium", "firefox", "webkit"])
    a = ap.parse_args()
    url = a.url.rstrip("/") + "/"
    shots = SHOTS / a.browser
    with sync_playwright() as p:
        browser = getattr(p, a.browser).launch()
        for lang in ("es", "en"):
            for w, h in BREAKPOINTS:
                try:
                    run_case(browser, url, lang, w, h, shots)
                except Exception as e:  # a crash is a failure, never a silent skip
                    check(f"{lang} {w} crashed", False, f"{type(e).__name__}: {str(e)[:160]}")
        browser.close()
    bad = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(bad)} passed, {len(bad)} failed")
    print("RESULT: PASS" if not bad else "RESULT: FAIL")
    return 0 if not bad else 1


if __name__ == "__main__":
    sys.exit(main())
