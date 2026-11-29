#!/usr/bin/env python3
# ui_compare_check.py: fixed verifier of criterion U5 (compare after exploring) against a URL.
# Playwright (Python) drives the page in ES and EN at 375 and 1440 px: search QU0504, compare against QU1001, against chance and
# against another khipu with the keyboard only; every figure shown is checked against the JSON the page serves. Ends in "RESULT: PASS" or "RESULT: FAIL" (exit 1).
# Usage: python scripts/ui_compare_check.py --url http://localhost:4304 [--browser chromium|firefox|webkit]
# It is not edited to make a criterion pass: a failing criterion is fixed in the page.
from __future__ import annotations

import argparse
import json
import sys
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright

SHOTS = Path(r"C:\Users\Unknown Booty\Documents\Projects\Claude\ui-shots\uiux\compare")
LOCALES = {"es": "es-PE", "en": "en-US"}
BREAKPOINTS = [(375, 812), (1440, 900)]
COMPONENTS = ["sum", "structure", "color", "round"]
NA = {"es": "no aplica", "en": "not applicable"}
A_KEY, MODEL_KEY, OTHER_KEY, NO_NULL_KEY = "QU0504-KH0519", "QU1001", "QU0109-KH0112", "QU0009-KH0010"

results: list[tuple[str, bool, str]] = []
ENGINE = {"name": "chromium"}


def check(name: str, ok: bool, detail: str = "") -> None:
    results.append((name, bool(ok), detail))
    print(f"{'PASS' if ok else 'FAIL'}  {name}" + (f"  ({detail})" if detail else ""), flush=True)


def shot(page, name: str) -> None:
    """Screenshots for the PR; WebKit injects a stylesheet to take them, which the page CSP refuses and logs as a console error, so they are skipped there."""
    if ENGINE["name"] != "webkit":
        page.screenshot(path=str(SHOTS / f"{name}.png"))


def dec(s: str, lang: str) -> str:
    return s.replace(".", ",") if lang == "es" else s


def fixed3(v: float | None, lang: str) -> str:
    return NA[lang] if v is None else dec(f"{v:.3f}", lang)


def fmt_p(p: float, lang: str) -> str:
    return dec(f"{p:.1f}" if p >= 1 else (f"{p:.4g}" if p < 0.01 else f"{p:.4f}"), lang)


def get_json(base: str, path: str):
    req = urllib.request.Request(base + path, headers={"User-Agent": "Mozilla/5.0 (verifier)"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.load(r)


def shared(a: list[dict], b: list[dict]) -> tuple[int, int]:
    """Same pairing the page uses: value and color first, then value alone; returns (both, value-only) counted on A."""
    used = [False] * len(b)
    state = ["none"] * len(a)
    for i, ca in enumerate(a):
        if ca["value"] is None or ca["color"] is None:
            continue
        for j, cb in enumerate(b):
            if not used[j] and cb["value"] == ca["value"] and cb["color"] == ca["color"]:
                used[j], state[i] = True, "both"
                break
    for i, ca in enumerate(a):
        if state[i] != "none" or ca["value"] is None:
            continue
        for j, cb in enumerate(b):
            if not used[j] and cb["value"] == ca["value"]:
                used[j], state[i] = True, "value"
                break
    return state.count("both"), state.count("value")


def new_page(browser, lang: str, w: int, h: int, logs: list[str], reqs: list[str]):
    ctx = browser.new_context(viewport={"width": w, "height": h}, locale=LOCALES[lang], reduced_motion="reduce")
    page = ctx.new_page()
    page.on("console", lambda m: logs.append(f"{m.type}: {m.text}") if m.type in ("error", "warning") else None)
    page.on("pageerror", lambda e: logs.append(f"pageerror: {e}"))
    page.on("request", lambda r: reqs.append(r.url))
    return ctx, page


def table_values(page, side: str) -> dict[str, str]:
    return page.evaluate(
        """(side) => Object.fromEntries([...document.querySelectorAll('#compare table.cmp-table tr[data-comp]')]
             .map(tr => [tr.dataset.comp, tr.querySelector(`td[data-side="${side}"]`)?.textContent.trim() ?? '']))""",
        side,
    )


FACTS_JS = """() => Object.fromEntries([...document.querySelectorAll('#compare tr[data-fact]')]
  .map(tr => [tr.dataset.fact, tr.querySelector('td[data-side="a"]')?.textContent.trim()]))"""
SHARED_JS = """() => ['a','b'].map(s => { const l = [...document.querySelectorAll(`#compare ol.cmp-cords[data-side="${s}"] li`)];
  return [l.filter(x => x.dataset.shared === 'both').length, l.filter(x => x.dataset.shared === 'value').length, l.length]; })"""


def run(browser, base: str, lang: str, w: int, h: int, docs: dict) -> None:
    tag = f"{lang} {w}"
    logs: list[str] = []
    reqs: list[str] = []
    ctx, page = new_page(browser, lang, w, h, logs, reqs)
    page.add_init_script("window.__cmp = []; document.addEventListener('chiqaq:compare', e => window.__cmp.push(JSON.parse(JSON.stringify(e.detail))));")
    page.goto(base + "/", wait_until="load")
    page.wait_for_selector("#ask-q", state="attached", timeout=20000)
    page.wait_for_timeout(1500)
    check(f"[{tag}] first load requests nothing from data/compare/", not any("/data/compare/" in u for u in reqs), str([u for u in reqs if "/data/compare/" in u]))

    # explore first: search a khipu; the compare index loads only now
    page.locator("#ask-q").scroll_into_view_if_needed()
    page.fill("#ask-q", "QU0504")
    page.wait_for_selector("#search .sr-card", timeout=15000)
    page.wait_for_timeout(800)
    cards = page.locator("#search .sr-card", has_text="QU0504")
    check(f"[{tag}] search QU0504 lists the khipu", cards.count() >= 1)
    check(
        f"[{tag}] the compare index was requested by the search, the khipu file not yet",
        any(u.endswith("/data/compare/index.json") for u in reqs) and not any(f"/data/compare/{A_KEY}.json" in u for u in reqs),
    )
    start = cards.first.locator("button.cmp-start")
    check(f"[{tag}] the card offers a compare button of at least 44 px", start.count() == 1 and (start.bounding_box() or {}).get("height", 0) >= 43.5)
    if start.count() != 1:
        ctx.close()
        return
    start.focus()
    page.keyboard.press("Enter")
    page.wait_for_selector("#compare:not([hidden]) [data-role='a-id']", timeout=15000)
    check(f"[{tag}] A is the chosen khipu", page.locator("#compare [data-role='a-id']").inner_text().strip() == A_KEY)
    modes = page.locator("#compare button[data-mode]")
    check(f"[{tag}] three targets: khipu, model, chance", sorted(modes.evaluate_all("els => els.map(e => e.dataset.mode)")) == ["chance", "model", "other"])
    dims = modes.evaluate_all("els => els.map(e => ({h: e.getBoundingClientRect().height, p: e.getAttribute('aria-pressed')}))")
    check(f"[{tag}] target buttons are at least 44 px and carry aria-pressed", all(b["h"] >= 43.5 and b["p"] in ("true", "false") for b in dims), str(dims))

    # against QU1001
    page.locator("#compare button[data-mode='model']").click()
    page.wait_for_selector("#compare table.cmp-table tr[data-comp]", timeout=15000)
    page.wait_for_timeout(300)
    check(
        f"[{tag}] against QU1001: 4 component rows in a real table",
        page.locator("#compare table.cmp-table tr[data-comp]").count() == 4 and page.locator("#compare table.cmp-table th[scope='col']").count() >= 3,
    )
    for seg in ("S1", "S2"):
        if seg == "S2":
            page.locator("#compare button[data-seg='S2']").click()
            page.wait_for_timeout(300)
        a_sc, b_sc = docs[A_KEY][seg]["score"], docs[MODEL_KEY][seg]["score"]
        got_a, got_b = table_values(page, "a"), table_values(page, "b")
        check(f"[{tag}] {seg}: A components equal the JSON", all(got_a.get(c) == fixed3(a_sc[c], lang) for c in COMPONENTS), f"{got_a} vs {a_sc}")
        check(f"[{tag}] {seg}: QU1001 components equal the JSON", all(got_b.get(c) == fixed3(b_sc[c], lang) for c in COMPONENTS), f"{got_b} vs {b_sc}")
        nl = docs[A_KEY][seg]["null"]
        facts = page.evaluate(FACTS_JS)
        check(f"[{tag}] {seg}: p and p_bh equal the JSON", facts.get("p") == fmt_p(nl["p"], lang) and facts.get("p_bh") == fmt_p(nl["p_bh"], lang), str(facts))
    page.locator("#compare button[data-seg='S1']").click()
    page.wait_for_timeout(200)
    na_cells = page.locator("#compare tr[data-comp] td[data-side='a']", has_text=NA[lang]).count()
    check(f"[{tag}] null components are shown as {NA[lang]} with an explanation", na_cells == 3 and page.locator("#compare [data-role='na-note']").count() >= 1, f"na cells {na_cells}")
    meaning = page.locator("#compare tr[data-comp] [data-role='meaning']")
    check(f"[{tag}] every component has a meaning sentence", meaning.count() == 4 and all(len(x.strip()) > 20 for x in meaning.all_inner_texts()))
    check(f"[{tag}] the table links to the preregistration", page.locator("#compare a[href*='PREREGISTRO.md']").count() >= 1)
    ba = shared(docs[A_KEY]["cords"], docs[MODEL_KEY]["cords"])
    bb = shared(docs[MODEL_KEY]["cords"], docs[A_KEY]["cords"])
    got = page.evaluate(SHARED_JS)
    check(
        f"[{tag}] shared cords highlighted on both sides as the JSON gives",
        got[0][:2] == list(ba) and got[1][:2] == list(bb) and got[0][2] == len(docs[A_KEY]["cords"]),
        f"{got} vs {ba} {bb}",
    )
    check(f"[{tag}] the shared cords are described in words, not only by color", page.locator("#compare [data-role='shared-summary']").inner_text().strip() != "")
    ev = page.evaluate("window.__cmp")
    check(
        f"[{tag}] chiqaq:compare emitted with A and B cords",
        bool(ev) and ev[-1]["a"]["id"] == A_KEY and ev[-1]["b"]["id"] == MODEL_KEY and len(ev[-1]["a"]["cords"]) == len(docs[A_KEY]["cords"]),
        str(ev[-1:])[:200],
    )
    shot(page, f"model-{lang}-{w}")

    # against chance
    page.locator("#compare button[data-mode='chance']").click()
    page.wait_for_selector("#compare svg[role='img']", timeout=10000)
    nl = docs[A_KEY]["S1"]["null"]
    label = page.locator("#compare svg[role='img']").get_attribute("aria-label") or ""
    check(f"[{tag}] chance: histogram is an svg role=img whose label gives p", fmt_p(nl["p"], lang) in label, label[:140])
    bars = page.locator("#compare svg[role='img'] rect[data-bin]").count()
    check(f"[{tag}] chance: one bar per null bin", bars == len(nl["bins"]), str(bars))
    marker = page.locator("#compare svg[role='img'] [data-observed]")
    check(f"[{tag}] chance: observed marker at the JSON value", marker.count() == 1 and abs(float(marker.get_attribute("data-observed")) - nl["observed"]) < 1e-9)
    shown_p = page.locator("#compare [data-role='p-value']").inner_text()
    check(f"[{tag}] chance: p shown equals the JSON", fmt_p(nl["p"], lang) in shown_p, shown_p)
    read = page.locator("#compare [data-role='reading']").inner_text().lower()
    check(f"[{tag}] chance: the reading does not claim evidence", ("not evidence" in read) or ("no es evidencia" in read), read[:160])
    ev = page.evaluate("window.__cmp")
    check(f"[{tag}] chance: chiqaq:compare with b null", ev[-1]["b"] is None and ev[-1]["a"]["id"] == A_KEY)
    shot(page, f"chance-{lang}-{w}")

    # another khipu, keyboard only
    page.locator("#compare button[data-mode='other']").focus()
    page.keyboard.press("Enter")
    page.wait_for_selector("#cmp-b-q", timeout=10000)
    page.locator("#cmp-b-q").focus()
    page.keyboard.type("QU0109")
    page.wait_for_selector(f"#compare .cmp-pick[data-id='{OTHER_KEY}']", timeout=15000)
    page.keyboard.press("Tab")
    focused = page.evaluate("document.activeElement?.dataset?.id ?? ''")
    check(f"[{tag}] other khipu: Tab from the field reaches the first match", focused == OTHER_KEY, focused)
    page.keyboard.press("Enter")
    page.wait_for_selector("#compare table.cmp-table tr[data-comp]", timeout=15000)
    page.wait_for_timeout(300)
    got_b = table_values(page, "b")
    sc = docs[OTHER_KEY]["S1"]["score"]
    check(f"[{tag}] other khipu: B components equal the JSON", all(got_b.get(c) == fixed3(sc[c], lang) for c in COMPONENTS), str(got_b))
    ev = page.evaluate("window.__cmp")
    check(f"[{tag}] other khipu: chiqaq:compare names B", ev[-1]["b"] is not None and ev[-1]["b"]["id"] == OTHER_KEY)
    shot(page, f"other-{lang}-{w}")

    # a khipu with no null: chance says so instead of drawing an empty chart
    page.fill("#ask-q", "QU0009")
    page.wait_for_selector("#search .sr-card button.cmp-start", timeout=15000)
    page.wait_for_timeout(800)
    page.locator("#search .sr-card", has_text="QU0009").first.locator("button.cmp-start").focus()
    page.keyboard.press("Enter")
    page.wait_for_selector(f"#compare [data-role='a-id']:text-is('{NO_NULL_KEY}')", timeout=10000)
    page.locator("#compare button[data-mode='chance']").click()
    page.wait_for_timeout(300)
    check(f"[{tag}] chance on a not evaluable khipu: no histogram, a reason", page.locator("#compare svg[role='img']").count() == 0 and page.locator("#compare [data-role='no-null']").count() == 1)

    check(f"[{tag}] no horizontal overflow", page.evaluate("document.documentElement.scrollWidth <= innerWidth"))
    check(f"[{tag}] console without errors", not logs, "; ".join(logs)[:300])
    fonts = ("https://fonts.googleapis.com/", "https://fonts.gstatic.com/")  # already requested by the base page, allowed by its CSP
    outside = [u for u in reqs if not (u.startswith(base) or u.startswith("data:") or u.startswith("blob:") or u.startswith(fonts))]
    check(f"[{tag}] the comparison adds no request to another site", not outside, str(outside[:3]))
    ctx.close()


def run_self(browser, base: str, lang: str) -> None:
    """A is the model itself: comparing it against QU1001 is disabled with a note; the comparison code is a lazy chunk."""
    tag = f"{lang} self"
    logs: list[str] = []
    reqs: list[str] = []
    ctx, page = new_page(browser, lang, 1440, 900, logs, reqs)
    page.goto(base + "/", wait_until="load")
    page.wait_for_selector("#ask-q", state="attached", timeout=20000)
    page.wait_for_timeout(1500)
    check(f"[{tag}] first load does not fetch the comparison chunk", not any("compareView" in u for u in reqs), str([u for u in reqs if "compareView" in u]))
    page.fill("#ask-q", "QU1001")
    page.wait_for_selector("#search .sr-card button.cmp-start", timeout=15000)
    page.locator("#search .sr-card", has_text="QU1001").first.locator("button.cmp-start").focus()
    page.keyboard.press("Enter")
    page.wait_for_selector("#compare:not([hidden]) [data-role='a-id']", timeout=15000)
    check(f"[{tag}] opening the comparison fetches the chunk", any("compareView" in u for u in reqs))
    btn = page.locator("#compare button[data-mode='model']")
    check(f"[{tag}] against QU1001 is aria-disabled when A is QU1001", btn.get_attribute("aria-disabled") == "true")
    note = page.locator("#compare [data-role='self-note']")
    check(f"[{tag}] a note says A is already the model", note.count() == 1 and note.is_visible() and len(note.inner_text()) > 10)
    btn.click(force=True)  # Playwright treats aria-disabled as not actionable
    page.wait_for_timeout(500)
    check(f"[{tag}] clicking the disabled option compares nothing", page.locator("#compare table.cmp-table").count() == 0)
    check(f"[{tag}] console without errors", not logs, "; ".join(logs)[:200])
    ctx.close()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", required=True)
    ap.add_argument("--browser", default="chromium", choices=["chromium", "firefox", "webkit"])
    a = ap.parse_args()
    base = a.url.rstrip("/")
    ENGINE["name"] = a.browser
    SHOTS.mkdir(parents=True, exist_ok=True)
    try:
        docs = {k: get_json(base, f"/data/compare/{k}.json") for k in (A_KEY, MODEL_KEY, OTHER_KEY)}
        index = get_json(base, "/data/compare/index.json")
        check("compare index served with its provenance", "dev/analisis@80319cc" in index["source"] and index["count"] == len(index["entries"]), index["source"])
        model = get_json(base, "/data/QU1001.S1.json")
        check("QU1001 of the compare data equals the model view the page ships", docs[MODEL_KEY]["S1"]["score"] == model["score"] and docs[MODEL_KEY]["cords"] == model["cords"])
    except Exception as e:  # without data nothing else can be compared
        check("compare data served", False, f"{type(e).__name__}: {str(e)[:120]}")
        print("RESULT: FAIL")
        return 1
    with sync_playwright() as p:
        browser = getattr(p, a.browser).launch()
        for lang in ("es", "en"):
            for w, h in BREAKPOINTS:
                try:
                    run(browser, base, lang, w, h, docs)
                except Exception as e:  # a crash is a failure, never a silent skip
                    check(f"[{lang} {w}] crashed", False, f"{type(e).__name__}: {str(e)[:200]}")
        for lang in ("es", "en"):
            try:
                run_self(browser, base, lang)
            except Exception as e:
                check(f"[{lang} self] crashed", False, f"{type(e).__name__}: {str(e)[:200]}")
        browser.close()
    bad = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(bad)} passed, {len(bad)} failed")
    print("RESULT: PASS" if not bad else "RESULT: FAIL")
    return 0 if not bad else 1


if __name__ == "__main__":
    sys.exit(main())
