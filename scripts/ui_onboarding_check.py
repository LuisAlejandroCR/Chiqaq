#!/usr/bin/env python3
# ui_onboarding_check.py: fixed verifier of criteria U1 (onboarding by cards, visible journey), U3 (More explanation switch),
# the two-panel cover (decision 4) and the level-card order (U14) of the UI/UX redesign, against a URL.
# Playwright (Python) drives the page in ES and EN at 375 and 1440 px; it ends with "RESULT: PASS" or "RESULT: FAIL" (exit 1).
# Usage: python scripts/ui_onboarding_check.py --url https://uiux-onboarding.chiqaq.pages.dev [--browser chromium|firefox|webkit]
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

SHOTS = Path(r"C:\Users\Unknown Booty\Documents\Projects\Claude\ui-shots\uiux\onboarding")
LOCALES = {"es": "es-PE", "en": "en-US"}
BREAKPOINTS = [(375, 812), (1440, 900)]
CITE_RE = {"es": r"respuestas de la organizaci[óo]n del evento, 28-nov-2026", "en": r"28[- ]nov(?:ember)?[- ]2026"}
IDEAS = {
    "es": {
        "left": r"izquierda",
        "group": r"grupo manda sobre el color",
        "order": r"\bel orden determina la funci[óo]n\b",
        "steps": r"selecci[óo]n de material.*hilado.*te[ñn]ido.*torcido.*cord[óo]n.*ordenamiento.*color.*nudo.*marca",
    },
    "en": {
        "left": r"left",
        "group": r"group.*over.*colou?r",
        "order": r"\bthe order determines the function\b",
        "steps": r"material selection.*spinning.*dyeing.*twisting.*cord.*ordering.*colou?r.*knot.*mark",
    },
}
SKIP_TEXT = {"es": "Ya conozco los khipus", "en": "I know khipus"}
TOGGLE_TEXT = {"es": "Más explicación", "en": "More explanation"}
LEVEL_ORDER = [["III", "#nivel-iii"], ["II", "#nivel-ii"], ["I", "#nivel-i"]]

results: list[tuple[str, bool, str]] = []


def check(name: str, ok: bool, detail: str = "") -> None:
    results.append((name, bool(ok), detail))
    print(f"{'PASS' if ok else 'FAIL'}  {name}" + (f"  ({detail})" if detail else ""), flush=True)


def new_page(browser, lang: str, w: int, h: int, logs: list[str], *, block_storage: bool = False, reduced: bool = False):
    ctx = browser.new_context(viewport={"width": w, "height": h}, locale=LOCALES[lang], reduced_motion="reduce" if reduced else "no-preference")
    if block_storage:
        ctx.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw new DOMException('blocked','SecurityError')}});")
    page = ctx.new_page()
    page.on("console", lambda m: logs.append(f"{m.type}: {m.text}") if m.type == "error" else None)
    page.on("pageerror", lambda e: logs.append(f"pageerror: {e}"))
    return ctx, page


def load(page, url: str) -> None:
    page.goto(url, wait_until="load")
    page.wait_for_selector("#ch5 h2", timeout=20000)
    page.wait_for_timeout(900)


WORDS_JS = """(sel) => { const e = document.querySelector(sel); if (!e) return -1;
  return e.innerText.split(/\\s+/).filter(Boolean).length; }"""
VISIBLE_JS = """(el) => { const r = el.getClientRects(); const s = getComputedStyle(el);
  return r.length > 0 && r[0].width > 0 && r[0].height > 0 && s.display !== 'none' && s.visibility !== 'hidden'; }"""


def visible_els(page, sel: str):
    return [e for e in page.query_selector_all(sel) if page.evaluate(VISIBLE_JS, e)]


SUMMARY_JS = """() => [...document.querySelectorAll('summary')].filter(e => { const r = e.getClientRects(); return r.length && r[0].width > 0 && r[0].height > 0; }).map(e => {
  const s = getComputedStyle(e); const b = getComputedStyle(e, '::before'); const c = b.content;
  const marker = !!e.querySelector('svg') || (s.display === 'list-item' && s.listStyleType !== 'none') || (c && c !== 'none' && c !== 'normal' && c !== '""' && c !== "''");
  return [e.textContent.trim().slice(0, 30), !!marker, Math.round(e.getBoundingClientRect().height)]; })"""


def check_summaries(page, tag: str, where: str) -> None:
    rows = page.evaluate(SUMMARY_JS)
    bad = [r for r in rows if not r[1] or r[2] < 44]
    check(f"{tag} {where}: every visible summary has an indicator and is >= 44 px", bool(rows) and not bad, str(bad or rows))


def step_cards(page, tag: str, lang: str, tab_index: int, want_ideas: bool) -> None:
    page.click(f"#reto-tab-{tab_index}")
    page.wait_for_timeout(150)
    panel = f"#reto-panel-{tab_index}"
    cnt = page.query_selector(f"{panel} [data-onboard-count]")
    check(f"{tag} tab{tab_index} counter present", cnt is not None)
    if cnt is None:
        return
    m = re.match(r"^(\d+) (?:de|of) (\d+)$", cnt.inner_text().strip())
    check(f"{tag} tab{tab_index} counter 'n de N' form", bool(m), cnt.inner_text().strip())
    if not m:
        return
    total = int(m.group(2))
    check(f"{tag} tab{tab_index} has several cards", total >= 3, str(total))
    nxt = page.query_selector(f"{panel} [data-onboard-next]")
    prv = page.query_selector(f"{panel} [data-onboard-prev]")
    check(f"{tag} tab{tab_index} next/prev exist", nxt is not None and prv is not None)
    if nxt is None or prv is None:
        return
    for nm, b in (("next", nxt), ("prev", prv)):
        bb = b.bounding_box()
        check(f"{tag} tab{tab_index} {nm} >= 44 px", bb is not None and bb["width"] >= 44 and bb["height"] >= 44, f"{bb and (round(bb['width']), round(bb['height']))}")
    texts, over, cites = [], [], 0
    for i in range(total):
        wc = page.evaluate(WORDS_JS, panel)
        texts.append(page.inner_text(panel).lower())
        if wc > 50:
            over.append((i + 1, wc))
        if visible_els(page, f'{panel} [data-cite="org-2026-11-28"]'):
            cites += 1
        if i < total - 1:
            if i == 0:
                nxt.focus()
                page.keyboard.press("Enter")  # keyboard operation of the first step
            else:
                nxt.click()
            page.wait_for_timeout(80)
    check(f"{tag} tab{tab_index} every card <= 50 visible words", not over, str(over))
    last = page.query_selector(f"{panel} [data-onboard-count]").inner_text().strip()
    check(f"{tag} tab{tab_index} keyboard Enter advanced, reached {total} de {total}", re.match(rf"^{total} (?:de|of) {total}$", last) is not None, last)
    prv.focus()
    page.keyboard.press("Enter")
    back = page.query_selector(f"{panel} [data-onboard-count]").inner_text().strip()
    check(f"{tag} tab{tab_index} keyboard Previous goes back", re.match(rf"^{total - 1} (?:de|of) {total}$", back) is not None, back)
    if want_ideas:
        whole = " ".join(texts)
        for key, rx in IDEAS[lang].items():
            check(f"{tag} idea '{key}' present", re.search(rx, whole, re.S) is not None)
        check(f"{tag} organization cite visible on its cards", cites >= 2, str(cites))
        check(f"{tag} cite text", re.search(CITE_RE[lang], whole) is not None)
        check(f"{tag} no '10 pasos' / '10 steps'", re.search(r"\b10 (pasos|steps)", whole) is None)


def run(browser, url: str, lang: str, w: int, h: int) -> None:
    tag = f"{lang}@{w}"
    logs: list[str] = []
    ctx, page = new_page(browser, lang, w, h, logs)
    load(page, url)
    SHOTS.mkdir(parents=True, exist_ok=True)
    page.screenshot(path=str(SHOTS / f"first-{tag}.png"))
    # ---- cover: exactly two panels
    panels = visible_els(page, ".cover [data-panel]")
    check(f"{tag} cover shows exactly 2 panels", len(panels) == 2, str(len(panels)))
    # ---- U14: level cards in the order III, II, I with ids and data-level-card
    cards = page.eval_on_selector_all("[data-level-card]", "els => els.map(e => [e.dataset.levelCard, e.getAttribute('href')])")
    check(f"{tag} level cards order III>II>I with hrefs", cards == LEVEL_ORDER, str(cards))
    # ---- U3: first visit
    extras = page.query_selector_all("[data-extra]")
    check(f"{tag} U3 data-extra layers exist", len(extras) >= 1, str(len(extras)))
    vis = [e for e in extras if page.evaluate(VISIBLE_JS, e)]
    check(f"{tag} U3 first visit: no [data-extra] visible", not vis, str(len(vis)))
    tg = page.query_selector("button[data-extra-toggle]")
    check(f"{tag} U3 toggle exists in the header", tg is not None and page.evaluate("e => !!e.closest('header')", tg))
    if tg:
        bb = tg.bounding_box()
        check(f"{tag} U3 toggle >= 44 px", bb is not None and bb["width"] >= 44 and bb["height"] >= 44, f"{bb and (round(bb['width']), round(bb['height']))}")
        check(f"{tag} U3 toggle label", TOGGLE_TEXT[lang] in (tg.inner_text() + (tg.get_attribute("aria-label") or "")))
        check(f"{tag} U3 toggle starts aria-pressed=false", tg.get_attribute("aria-pressed") == "false")
        check(f"{tag} U3 toggle inside viewport", bb is not None and bb["x"] >= 0 and bb["x"] + bb["width"] <= w + 1, f"{bb}")
        check(f"{tag} U3 no horizontal overflow", page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"))
        tg.click()
        page.wait_for_timeout(150)
        all_x = page.query_selector_all("[data-extra]")
        vis2 = [e for e in all_x if page.evaluate(VISIBLE_JS, e)]
        check(f"{tag} U3 on: every [data-extra] visible", len(vis2) == len(all_x), f"{len(vis2)}/{len(all_x)}")
        check(f"{tag} U3 on: aria-pressed=true", page.query_selector("button[data-extra-toggle]").get_attribute("aria-pressed") == "true")
        page.screenshot(path=str(SHOTS / f"extra-on-{tag}.png"))
        page.reload(wait_until="load")
        page.wait_for_selector("#ch5 h2")
        page.wait_for_timeout(600)
        check(f"{tag} U3 reload keeps the state", page.query_selector("button[data-extra-toggle]").get_attribute("aria-pressed") == "true")
        page.query_selector("button[data-extra-toggle]").click()  # back off
    check(f"{tag} glossary popovers stay available", len(page.query_selector_all("button.term")) >= 1)
    # ---- U1
    check(f"{tag} U1 History is the active tab on the first visit", page.query_selector(".tabpanel:not([hidden])").get_attribute("id") == "reto-panel-0")
    wc = page.evaluate(WORDS_JS, "#reto-panel-0")
    check(f"{tag} U1 first card <= 50 visible words", 0 < wc <= 50, str(wc))
    skip = page.query_selector("a[data-expert-skip]")
    check(f"{tag} U1 expert shortcut", skip is not None and SKIP_TEXT[lang] in skip.inner_text() and skip.get_attribute("href") == "#ch3")
    steps = page.eval_on_selector_all(".journey li", "els => els.map(e => [(e.querySelector('small')||{}).textContent||'', e.querySelector('a').getAttribute('href')])")
    check(f"{tag} U1 journey: 5 steps, each says where it leads", len(steps) == 5 and all(len(s[0].strip()) > 8 and s[1] for s in steps), str(steps))
    check_summaries(page, tag, "cover + history")
    page.screenshot(path=str(SHOTS / f"history-{tag}.png"))
    step_cards(page, tag, lang, 0, False)
    html = page.inner_html("#reto-panel-0")
    check(f"{tag} U1 timeline refs kept (Urton DOI)", "10.1017/S0003598X00050316" in html)
    check(f"{tag} U1 Parssinen reference with OL16221917M", "https://openlibrary.org/books/OL16221917M" in html and "Textos andinos" in html)
    step_cards(page, tag, lang, 1, True)
    page.click("#reto-tab-1")
    check_summaries(page, tag, "read tab")
    page.screenshot(path=str(SHOTS / f"read-{tag}.png"))
    if page.query_selector("a[data-expert-skip]"):
        page.click("a[data-expert-skip]")
        page.wait_for_timeout(300)
    check(f"{tag} U1 expert shortcut goes to #ch3", page.evaluate("location.hash") == "#ch3")
    check(f"{tag} console errors == 0", not logs, "; ".join(logs[:3]))
    ctx.close()
    # ---- U3 with localStorage blocked
    logs2: list[str] = []
    ctx, page = new_page(browser, lang, w, h, logs2, block_storage=True)
    load(page, url)
    check(f"{tag} U3 blocked localStorage: loads without console errors", not logs2 and page.query_selector("button[data-extra-toggle]") is not None, "; ".join(logs2[:3]))
    ctx.close()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", required=True)
    ap.add_argument("--browser", default="chromium", choices=["chromium", "firefox", "webkit"])
    a = ap.parse_args()
    with sync_playwright() as p:
        browser = getattr(p, a.browser).launch()
        for lang in ("es", "en"):
            for w, h in BREAKPOINTS:
                run(browser, a.url, lang, w, h)
        browser.close()
    bad = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(bad)}/{len(results)} checks passed")
    print("RESULT: " + ("PASS" if not bad else "FAIL"))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
