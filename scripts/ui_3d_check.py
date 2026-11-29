#!/usr/bin/env python3
# ui_3d_check.py: fixed verifier of criterion U13 (the khipu drawn in 3D on a canvas, with credit) against a URL.
# Playwright (Python) drives the page in ES and EN at 375 and 1440 px; it ends with "RESULT: PASS" or "RESULT: FAIL" (exit 1).
# Usage: python scripts/ui_3d_check.py --url http://localhost:4306 [--browser chromium|firefox|webkit]
# It is not edited to make a criterion pass: a failing criterion is fixed in the page.
from __future__ import annotations

import argparse
import json
import subprocess
import sys
import urllib.request
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
SHOTS = Path(r"C:\Users\Unknown Booty\Documents\Projects\Claude\ui-shots\uiux\khipu3d")
LOCALES = {"es": "es-PE", "en": "en-US"}
BREAKPOINTS = [(375, 812), (1440, 900)]
# Hosts the base page already requests (Google Fonts, allowed by the CSP); anything else is a new external request.
PREEXISTING_HOSTS = {"fonts.googleapis.com", "fonts.gstatic.com"}
MODEL_URL = "https://sketchfab.com/3d-models/quipu-b7be24a001f4425bb9d13d53b41c528f"
LICENSE_URL = "https://creativecommons.org/licenses/by-nc/4.0/"
TITLE = {"es": "El khipu en 3D", "en": "The khipu in 3D"}

results: list[tuple[str, bool, str]] = []


def check(name: str, ok: bool, detail: str = "") -> None:
    results.append((name, bool(ok), detail))
    print(f"{'PASS' if ok else 'FAIL'}  {name}" + (f"  ({detail})" if detail else ""), flush=True)


def new_page(browser, lang: str, w: int, h: int, *, reduced: bool, logs: list[str], hosts: set[str], origin: str):
    ctx = browser.new_context(
        viewport={"width": w, "height": h},
        locale=LOCALES[lang],
        reduced_motion="reduce" if reduced else "no-preference",
    )
    page = ctx.new_page()
    page.on("console", lambda m: logs.append(f"{m.type}: {m.text}") if m.type == "error" else None)
    page.on("pageerror", lambda e: logs.append(f"pageerror: {e}"))

    def on_request(r) -> None:
        u = urlparse(r.url)
        if u.scheme in ("http", "https") and u.netloc != origin:
            hosts.add(u.hostname or u.netloc)

    page.on("request", on_request)
    return ctx, page


def pixels(page) -> str:
    return page.evaluate(
        """() => { const c = document.querySelector('#khipu3d canvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
                   let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7 + d[i + 3]) | 0; return String(h); }"""
    )


def run(browser, url: str, lang: str, w: int, h: int, cords_json: list, origin: str) -> None:
    tag = f"{lang} {w}px"
    logs: list[str] = []
    hosts: set[str] = set()
    ctx, page = new_page(browser, lang, w, h, reduced=True, logs=logs, hosts=hosts, origin=origin)
    page.goto(url, wait_until="load")
    page.wait_for_selector("#khipu3d canvas", state="attached", timeout=20000)
    page.wait_for_selector("#khipu3d canvas[data-cords]", state="attached", timeout=20000)
    page.wait_for_timeout(600)
    sec = page.locator("#khipu3d")
    sec.scroll_into_view_if_needed()
    page.wait_for_timeout(400)

    canvas = page.locator("#khipu3d canvas")
    check(f"canvas present and focusable [{tag}]", canvas.count() == 1 and canvas.get_attribute("tabindex") == "0" and canvas.get_attribute("role") == "img")
    label = canvas.get_attribute("aria-label") or ""
    check(f"aria-label names the count and the instructions [{tag}]", str(len(cords_json)) in label and len(label) > 40, label[:100])
    check(f"data-cords equals cords.length of the JSON [{tag}]", canvas.get_attribute("data-cords") == str(len(cords_json)), f"{canvas.get_attribute('data-cords')} vs {len(cords_json)}")
    h2 = page.locator("#khipu3d h2#h3d")
    check(f"h2#h3d with the section title [{tag}]", h2.count() == 1 and h2.inner_text().strip() == TITLE[lang], h2.inner_text() if h2.count() else "")

    # drew something: not a blank canvas
    blank = page.evaluate(
        """() => { const c = document.querySelector('#khipu3d canvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
                   let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n; }"""
    )
    check(f"canvas has painted pixels [{tag}]", blank > 500, str(blank))

    # reduced motion: still view, then ArrowRight changes the pixels
    p0 = pixels(page)
    page.wait_for_timeout(500)
    p1 = pixels(page)
    check(f"reduced motion: no automatic turn [{tag}]", p0 == p1)
    canvas.focus()
    page.keyboard.press("ArrowRight")
    page.wait_for_timeout(250)
    p2 = pixels(page)
    check(f"ArrowRight changes the pixels [{tag}]", p2 != p1)
    page.keyboard.press("ArrowLeft")
    page.wait_for_timeout(250)
    check(f"ArrowLeft changes the pixels back [{tag}]", pixels(page) != p2)

    # buttons
    btns = page.locator("#khipu3d button")
    sizes = btns.evaluate_all("els => els.map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; })")
    check(f"rotate buttons >= 44 px [{tag}]", len(sizes) >= 2 and all(a >= 44 and b >= 44 for a, b in sizes), str(sizes))
    before = pixels(page)
    btns.nth(1).click()
    page.wait_for_timeout(250)
    check(f"right button changes the pixels [{tag}]", pixels(page) != before)

    # drag with the pointer
    box = canvas.bounding_box()
    before = pixels(page)
    page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    page.mouse.down()
    page.mouse.move(box["x"] + box["width"] / 2 + 80, box["y"] + box["height"] / 2, steps=6)
    page.mouse.up()
    page.wait_for_timeout(250)
    check(f"drag changes the pixels [{tag}]", pixels(page) != before)

    # credit
    credit = page.locator("#khipu3d .k3-credit")
    text = credit.inner_text() if credit.count() else ""
    hrefs = credit.locator("a").evaluate_all("els => els.map(e => e.href)") if credit.count() else []
    check(f"credit names Daganibulo, Sketchfab and CC BY-NC 4.0 [{tag}]", "Daganibulo" in text and "CC BY-NC 4.0" in text and "Sketchfab" in text, text[:140])
    check(f"credit links to the model and to the license [{tag}]", MODEL_URL in hrefs and LICENSE_URL in hrefs, str(hrefs))
    changes = {"es": "Cambios", "en": "Changes"}[lang]
    check(f"credit lists the changes and non-commercial use [{tag}]", changes in text and ("no comercial" in text.lower() or "non-commercial" in text.lower()))

    # compare event: A and B drawn, a title per khipu
    page.evaluate(
        """(c) => document.dispatchEvent(new CustomEvent('chiqaq:compare', { detail: { a: { id: 'QU1001', cords: c }, b: { id: 'QU0504', cords: c.slice(0, 10) } } }))""",
        cords_json,
    )
    page.wait_for_timeout(400)
    both = canvas.get_attribute("data-cords")
    check(f"compare event draws A and B [{tag}]", both == str(len(cords_json) + 10), str(both))
    check(f"aria-label names both khipus [{tag}]", "QU0504" in (canvas.get_attribute("aria-label") or ""))
    page.screenshot(path=str(SHOTS / f"compare-{lang}-{w}.png"))
    page.evaluate(
        """(c) => document.dispatchEvent(new CustomEvent('chiqaq:compare', { detail: { a: { id: 'QU1001', cords: c }, b: null } }))""",
        cords_json,
    )
    page.wait_for_timeout(300)
    check(f"compare with b=null shows only A [{tag}]", canvas.get_attribute("data-cords") == str(len(cords_json)))

    check(f"no horizontal scroll [{tag}]", page.evaluate("document.documentElement.scrollWidth <= innerWidth"))
    sec.scroll_into_view_if_needed()
    page.wait_for_timeout(300)
    sec.screenshot(path=str(SHOTS / f"khipu3d-{lang}-{w}.png"))
    check(f"no external requests beyond the pre-existing fonts [{tag}]", hosts <= PREEXISTING_HOSTS, str(sorted(hosts - PREEXISTING_HOSTS)))
    # Only the CSP refusal of the <style> that Playwright injects when capturing in WebKit is ignored; any other error counts.
    real_logs = [m for m in logs if "Refused to apply a stylesheet" not in m and "Refused to apply inline style" not in m]
    check(f"console without errors [{tag}]", not real_logs, "; ".join(real_logs)[:200])
    ctx.close()

    # animated context (no reduced motion): the page still loads without errors and the canvas stays drawn
    logs2: list[str] = []
    ctx, page = new_page(browser, lang, w, h, reduced=False, logs=logs2, hosts=set(), origin=origin)
    page.goto(url, wait_until="load")
    page.wait_for_selector("#khipu3d canvas[data-cords]", state="attached", timeout=20000)
    page.locator("#khipu3d").scroll_into_view_if_needed()
    page.wait_for_timeout(500)
    ok = page.locator("#khipu3d canvas").get_attribute("data-cords") == str(len(cords_json)) and not logs2
    check(f"animated context: data-cords set, console clean [{tag}]", ok, "; ".join(logs2)[:200])
    ctx.close()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", required=True)
    ap.add_argument("--browser", default="chromium", choices=["chromium", "firefox", "webkit"])
    a = ap.parse_args()
    url = a.url.rstrip("/") + "/"
    SHOTS.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(url + "data/QU1001.S1.json", headers={"User-Agent": "Mozilla/5.0 (verifier)"})
    with urllib.request.urlopen(req, timeout=20) as r:
        cords_json = json.load(r)["cords"]
    origin = urlparse(url).netloc
    with sync_playwright() as p:
        browser = getattr(p, a.browser).launch()
        for lang in ("es", "en"):
            for w, h in BREAKPOINTS:
                try:
                    run(browser, url, lang, w, h, cords_json, origin)
                except Exception as e:  # a crash is a failure, never a silent skip
                    check(f"crashed [{lang} {w}px]", False, f"{type(e).__name__}: {str(e)[:200]}")
        browser.close()
    diff = subprocess.run(
        ["git", "diff", "origin/ui/uiux-base", "--", "web/package.json", "web/package-lock.json", "web/public/_headers"],
        cwd=ROOT, capture_output=True, text=True,
    ).stdout
    check("package.json, lockfile and _headers unchanged", diff.strip() == "")
    bad = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(bad)} passed, {len(bad)} failed")
    print("RESULT: PASS" if not bad else "RESULT: FAIL")
    return 0 if not bad else 1


if __name__ == "__main__":
    sys.exit(main())
