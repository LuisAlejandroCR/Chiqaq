#!/usr/bin/env python3
# ui_khipu_check.py: fixed verifier of the UI/UX khipu criteria U2 (levels, single-cord selection) and U9 (Real/Mezclado moved to chapter 4).
# Playwright (Python) drives the page in ES and EN at 375 and 1440 px; it ends with "RESULT: PASS" or "RESULT: FAIL" (exit 1).
# Usage: python scripts/ui_khipu_check.py --url http://localhost:4302 [--browser chromium|firefox|webkit]
# It is not edited to make a criterion pass: a failing criterion is fixed in the page.
from __future__ import annotations

import argparse
import io
import re
import sys
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

SHOTS = Path(r"C:\Users\Unknown Booty\Documents\Projects\Claude\ui-shots\uiux\khipu")
LOCALES = {"es": "es-PE", "en": "en-US"}
BREAKPOINTS = [(375, 812), (1440, 900)]
CANVAS = "#ch0 canvas.khipu-canvas"
NO_TAP_ES = re.compile(r"\b(toca|tocar|tocan|toque|pulsa|pulsar|pulse|pasa el cursor|haz clic|clic)\b", re.I)
NO_TAP_EN = re.compile(r"\b(tap|touch|click|press|hover)\b", re.I)
SHUFFLE_LABEL = {"es": "Barajar las cuerdas", "en": "Shuffle the cords"}
SHUFFLE_PHRASE = {
    "es": re.compile(r"cuerdas barajadas.{0,60}1\.?000 veces", re.I | re.S),
    "en": re.compile(r"cords shuffled.{0,60}1,000 times", re.I | re.S),
}
RECORDED_RE = {"es": re.compile(r"orden registrado", re.I), "en": re.compile(r"recorded order", re.I)}
SHUFFLED_RE = {"es": re.compile(r"orden mezclado", re.I), "en": re.compile(r"shuffled order", re.I)}
OLD_HEADER_LABEL = {"es": "Orden de las cuerdas", "en": "Cord order"}

results: list[tuple[str, bool, str]] = []


def check(name: str, ok: bool, detail: str = "") -> None:
    results.append((name, bool(ok), detail))
    print(f"{'PASS' if ok else 'FAIL'}  {name}" + (f"  ({detail})" if detail else ""), flush=True)


def new_page(browser, lang: str, w: int, h: int, *, reduced: bool = False, logs: list[str] | None = None):
    ctx = browser.new_context(
        locale=LOCALES[lang],
        viewport={"width": w, "height": h},
        reduced_motion="reduce" if reduced else "no-preference",
        color_scheme="light",
    )
    page = ctx.new_page()
    if logs is not None:
        page.on("console", lambda m: logs.append(f"console: {m.text}") if m.type == "error" else None)
        page.on("pageerror", lambda e: logs.append(f"pageerror: {e}"))
    return page


def load(page, url: str) -> None:
    page.goto(url, wait_until="load")
    page.wait_for_selector(CANVAS, state="attached", timeout=60000)
    page.wait_for_timeout(600)


def real_errors(logs: list[str], mark: int) -> list[str]:
    """Console errors, minus the CSP report WebKit raises for the stylesheet Playwright injects while taking a screenshot
    (only for messages logged after `mark`, the log length when the first screenshot was taken)."""
    return logs[:mark] + [m for m in logs[mark:] if "Refused to apply a stylesheet" not in m]


def active(page) -> int:
    return int(page.locator(CANVAS).first.get_attribute("data-active-cords") or -1)


def signal_pixels(page, index: int, n: int = 26) -> tuple[int, int, float]:
    """Pixels near the --signal color on the hero canvas, in css px:
    (total, outside the lane (the cell-wide x strip) of cord `index`, bbox width of the colored pixels)."""
    sig = page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--signal').trim()")
    probe = page.evaluate(
        "(c)=>{const d=document.createElement('i');d.style.color=c;document.body.append(d);const v=getComputedStyle(d).color;d.remove();return v}",
        sig,
    )
    r, g, b = (int(float(v)) for v in re.findall(r"[0-9.]+", probe)[:3])
    frame_w = page.evaluate(f"document.querySelector('{CANVAS}').closest('.khipu-frame').clientWidth")
    cell = max(28.0, (frame_w - 56) / n)
    cssw = page.locator(CANVAS).first.bounding_box()["width"]
    center = (cssw - n * cell) / 2 + (index + 0.5) * cell
    shot = page.locator(CANVAS).first.screenshot()
    im = Image.open(io.BytesIO(shot)).convert("RGB")
    scale = im.width / cssw
    px = im.load()
    xs = [
        x / scale
        for y in range(im.height)
        for x in range(im.width)
        if abs(px[x, y][0] - r) + abs(px[x, y][1] - g) + abs(px[x, y][2] - b) < 40
    ]
    if not xs:
        return 0, 0, 0.0
    return len(xs), sum(1 for x in xs if abs(x - center) > cell / 2), max(xs) - min(xs)


def run_levels(browser, url: str, lang: str, w: int, h: int) -> None:
    tag = f"{lang} {w}"
    logs: list[str] = []
    page = new_page(browser, lang, w, h, logs=logs)
    load(page, url)
    page.evaluate("document.querySelector('#ch0').scrollIntoView({block: 'start', behavior: 'instant'})")  # top of the chapter: the scroll spine hands the cords to the hero canvas
    page.wait_for_timeout(1800)
    btns = page.locator("#ch0 [data-level-btn]")
    check(f"U2 {tag}: three level buttons", btns.count() == 3, f"n={btns.count()}")
    n1 = active(page)
    check(f"U2 {tag}: level 1 highlights <= 8 cords", 1 <= n1 <= 8, f"data-active-cords={n1}")
    if btns.count() == 3:
        sizes = [btns.nth(i).bounding_box() for i in range(3)]
        check(
            f"U2 {tag}: level buttons >= 44 px",
            all(s and s["width"] >= 44 and s["height"] >= 44 for s in sizes),
            str([(round(s["width"], 2), round(s["height"], 2)) for s in sizes if s]),
        )
        check(f"U2 {tag}: level buttons have aria-pressed", all(btns.nth(i).get_attribute("aria-pressed") in ("true", "false") for i in range(3)))
        check(f"U2 {tag}: level 1 pressed on load", btns.nth(0).get_attribute("aria-pressed") == "true")
        btns.nth(1).click()
        page.wait_for_timeout(700)
        n2 = active(page)
        check(f"U2 {tag}: level 2 shows the two blocks (more than level 1, fewer than 26)", n1 < n2 < 26, f"data-active-cords={n2}")
        note2 = page.locator("#ch0 .khipu-level-note").inner_text()
        check(f"U2 {tag}: level 2 explains why cords 22-24 are left out", bool(re.search(r"22–24", note2)) and bool(re.search(r"residual", note2, re.I)), note2[:120])
        btns.nth(2).click()
        page.wait_for_timeout(700)
        n3 = active(page)
        check(f"U2 {tag}: level 3 shows all 26 cords", n3 == 26, f"data-active-cords={n3}")
        check(
            f"U2 {tag}: level 3 pressed",
            btns.nth(2).get_attribute("aria-pressed") == "true" and btns.nth(0).get_attribute("aria-pressed") == "false",
        )
    # selection by keyboard: focus the canvas, arrows move, Enter does not break
    page.locator(CANVAS).first.focus()
    page.keyboard.press("ArrowRight")
    page.keyboard.press("ArrowRight")
    page.wait_for_timeout(400)
    idx = page.locator(CANVAS).first.get_attribute("data-selected-index")
    check(f"U2 {tag}: arrow keys select a cord (data-selected-index)", idx is not None and int(idx) >= 1, f"index={idx}")
    page.keyboard.press("ArrowRight")
    page.wait_for_timeout(200)
    idx2 = page.locator(CANVAS).first.get_attribute("data-selected-index")
    check(f"U2 {tag}: next arrow moves the selection", idx is not None and idx2 is not None and int(idx2) == int(idx) + 1, f"{idx}->{idx2}")
    page.wait_for_timeout(300)  # the selected cord settles to rest within 250 ms; measure after that
    mark = len(logs)
    count, outside, width = signal_pixels(page, int(idx2)) if idx2 is not None else (0, 0, 0.0)
    check(
        f"U2 {tag}: keyboard selection draws 0 px of the selection color outside the lane of its cord (cords swinging)",
        idx2 is not None and count > 0 and outside == 0,
        f"index={idx2} pixels={count} outside={outside}",
    )
    frame_w = page.evaluate(f"document.querySelector('{CANVAS}').closest('.khipu-frame').clientWidth")
    cell = max(28.0, (frame_w - 56) / 26)
    cb = page.locator(CANVAS).first.bounding_box()
    page.keyboard.press("Escape")
    hidx = None
    if idx2 is not None:
        cx = cb["x"] + (cb["width"] - 26 * cell) / 2 + (int(idx2) + 0.5) * cell
        page.mouse.move(cx, cb["y"] + 22)
        page.wait_for_timeout(300)
        hidx = page.locator(CANVAS).first.get_attribute("data-selected-index")
    count, outside, width = signal_pixels(page, int(hidx)) if hidx is not None else (0, 0, 0.0)
    check(
        f"U2 {tag}: hover selection draws 0 px of the selection color outside the lane of its cord (cords swinging)",
        hidx is not None and count > 0 and outside == 0,
        f"index={hidx} pixels={count} outside={outside}",
    )
    page.mouse.move(5, 5)
    page.locator(CANVAS).first.focus()
    page.keyboard.press("Enter")
    page.wait_for_timeout(300)
    label = page.locator("#ch0 .khipu-tag")
    try:
        label.first.wait_for(state="visible", timeout=3000)  # a loaded machine can delay the frame that shows the chip
    except Exception:
        pass
    ok_label = label.count() >= 1 and label.first.is_visible() and label.first.inner_text().strip() != ""
    check(f"U2 {tag}: the selected cord carries a value label", ok_label, label.first.inner_text() if label.count() else "none")
    errs = real_errors(logs, mark)
    check(f"U2 {tag}: console without errors", not errs, "; ".join(errs[:3]))
    page.screenshot(path=str(SHOTS / f"levels-{tag.replace(' ', '-')}.png"))  # after the console check: WebKit's screenshot injects a stylesheet that the CSP reports
    page.context.close()


def run_reduced(browser, url: str, lang: str) -> None:
    page = new_page(browser, lang, 1440, 900, reduced=True)
    load(page, url)
    btns = page.locator("#ch0 [data-level-btn]")
    if btns.count() == 3:
        btns.nth(2).click()
        state = page.evaluate(f"(()=>{{const c=document.querySelector('{CANVAS}');return [c.dataset.activeCords,c.dataset.fading]}})()")
        check(f"U2 {lang}: reduced motion, the level change is immediate", state == ["26", "0"], str(state))
    else:
        check(f"U2 {lang}: reduced motion, the level change is immediate", False, "no level buttons")
    page.locator(CANVAS).first.focus()
    for _ in range(3):
        page.keyboard.press("ArrowRight")
    page.wait_for_timeout(400)
    idx = page.locator(CANVAS).first.get_attribute("data-selected-index")
    count, outside, width = signal_pixels(page, int(idx)) if idx is not None else (0, 0, 0.0)
    check(
        f"U2 {lang}: reduced motion, selection color only in the strip of the selected cord, as a thin halo (no full-height rectangle)",
        idx is not None and count > 0 and outside == 0 and width <= 16,
        f"index={idx} pixels={count} outside={outside} width={width:.1f}px",
    )
    page.context.close()


def run_shuffle(browser, url: str, lang: str, w: int, h: int) -> None:
    tag = f"{lang} {w}"
    logs: list[str] = []
    page = new_page(browser, lang, w, h, logs=logs)
    load(page, url)
    page.wait_for_selector("#ch4 canvas.khipu-canvas", state="attached", timeout=60000)
    check(f"U9 {tag}: the page has no [data-mode]", page.locator("[data-mode]").count() == 0)
    check(
        f"U9 {tag}: header has no cord-order group",
        page.locator(f'#top [aria-label="{OLD_HEADER_LABEL[lang]}"]').count() == 0
        and page.locator(f'[aria-label="{OLD_HEADER_LABEL[lang]}"]').count() == 0,
    )
    htxt = " ".join(page.locator("#top").first.inner_text().split())
    check(f"U9 {tag}: header has no Real/Mezclado/Shuffled button", not re.search(r"\b(Real|Mezclado|Shuffled)\b", htxt), htxt[:80])
    btn = page.locator("#ch4 [data-shuffle-btn]")
    check(f"U9 {tag}: chapter 4 has the shuffle button", btn.count() == 1, f"n={btn.count()}")
    page.evaluate("document.querySelector('#ch4').scrollIntoView({block: 'start', behavior: 'instant'})")
    page.wait_for_timeout(1500)
    if btn.count() == 1:
        bb = btn.bounding_box()
        check(f"U9 {tag}: shuffle button >= 44 px", bool(bb and bb["width"] >= 44 and bb["height"] >= 44), f"{bb['width']:.0f}x{bb['height']:.0f}" if bb else "")
        check(f"U9 {tag}: shuffle label", btn.inner_text().strip() == SHUFFLE_LABEL[lang], btn.inner_text().strip())
        check(f"U9 {tag}: aria-pressed starts false", btn.get_attribute("aria-pressed") == "false")
        cv = page.locator("#ch4 canvas.khipu-canvas").first
        page.locator("#ch4 .chance-actions button").nth(1).click()  # skip the intro replay: the final order is the recorded one
        page.wait_for_timeout(400)
        off_label = cv.get_attribute("aria-label") or ""
        check(f"U9 {tag}: not pressed, the canvas name says recorded order", bool(RECORDED_RE[lang].search(off_label)) and not SHUFFLED_RE[lang].search(off_label), off_label)
        before = cv.get_attribute("data-order")
        btn.click()
        page.wait_for_timeout(1500)
        after = cv.get_attribute("data-order")
        check(f"U9 {tag}: pressing the button changes the cord order of QU1001", before is not None and after is not None and before != after, f"{before} -> {after}")
        check(f"U9 {tag}: aria-pressed becomes true", btn.get_attribute("aria-pressed") == "true")
        on_label = cv.get_attribute("aria-label") or ""
        check(f"U9 {tag}: pressed, the canvas name says shuffled order", bool(SHUFFLED_RE[lang].search(on_label)) and not RECORDED_RE[lang].search(on_label), on_label)
        btn.click()
        page.wait_for_timeout(1500)
        check(f"U9 {tag}: pressing again restores the recorded order", cv.get_attribute("data-order") == before and btn.get_attribute("aria-pressed") == "false")
    txt = page.evaluate(
        "(()=>{const s=document.querySelector('#ch4');return s.innerText+' '+[...s.querySelectorAll('[aria-label],[title]')].map(e=>(e.getAttribute('aria-label')||'')+' '+(e.title||'')).join(' ')})()"
    )
    bad = (NO_TAP_ES if lang == "es" else NO_TAP_EN).search(txt)
    check(f"U9 {tag}: chapter 4 has no instruction to touch/press cords", not bad, bad.group(0) if bad else "")
    check(f"U9 {tag}: chapter 4 explains the shuffle as the Level III operation", bool(SHUFFLE_PHRASE[lang].search(" ".join(txt.split()))))
    errs = real_errors(logs, len(logs))
    check(f"U9 {tag}: console without errors (chapter 5 coherent without modechange)", not errs, "; ".join(errs[:3]))
    page.screenshot(path=str(SHOTS / f"shuffle-{tag.replace(' ', '-')}.png"))
    page.context.close()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", required=True)
    ap.add_argument("--browser", default="chromium", choices=["chromium", "firefox", "webkit"])
    a = ap.parse_args()
    url = a.url.rstrip("/") + "/"
    SHOTS.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = getattr(p, a.browser).launch()
        for lang in LOCALES:
            for w, h in BREAKPOINTS:
                for fn in (run_levels, run_shuffle):
                    try:
                        fn(browser, url, lang, w, h)
                    except Exception as e:  # a crash is a failure, never a silent skip
                        check(f"{fn.__name__} {lang} {w} crashed", False, f"{type(e).__name__}: {str(e)[:160]}")
            try:
                run_reduced(browser, url, lang)
            except Exception as e:
                check(f"run_reduced {lang} crashed", False, f"{type(e).__name__}: {str(e)[:160]}")
        browser.close()
    bad = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(bad)} passed, {len(bad)} failed")
    print("RESULT: PASS" if not bad else "RESULT: FAIL")
    return 0 if not bad else 1


if __name__ == "__main__":
    sys.exit(main())
