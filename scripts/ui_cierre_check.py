#!/usr/bin/env python3
# ui_cierre_check.py: fixed verifier of the UI closing work (criteria C1-C8 plus the 1583 milestone citation) against a URL.
# Playwright (Python) drives the page in ES and EN at 375 and 1440 px; it ends with "RESULT: PASS" or "RESULT: FAIL" (exit 1).
# Usage: python scripts/ui_cierre_check.py --url https://ui-cierre.chiqaq.pages.dev [--browser chromium|firefox|webkit] [--full]
#   --full also runs the repository commands of C8 (tests, build, audit, pytest, _headers diff, dependencies, check_public).
# It is not edited to make a criterion pass: a failing criterion is fixed in the page.
from __future__ import annotations

import argparse
import io
import json
import re
import subprocess
import sys
import urllib.request
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
BASE = "origin/ui/reto-completa-khipu"
SHOTS = Path(r"C:\Users\Unknown Booty\Documents\Projects\Claude\ui-shots\cierre")

ANSWER = {
    "es": "Con esta regla, tal como se preregistró, no hay evidencia de la firma en el corpus; los controles muestran que la regla es demasiado permisiva para separar señal de azar.",
    "en": "With this rule, as preregistered, there is no evidence of the signature in the corpus; the controls show the rule is too permissive to separate signal from chance.",
}
IDENTITY = {
    "es": "Chiqaq pone a prueba una regla para encontrar el patrón de Huánuco en {n} khipus, y muestra con controles por qué no basta.",
    "en": "Chiqaq tests a rule for finding the Huánuco pattern in {n} khipus, and shows with controls why it is not enough.",
}
LEVELS = {
    "es": ("Nivel III · Validación", "Nivel I · Buscador visual", "Nivel II · Ranking", "ninguno sobrevive a BH"),
    "en": ("Level III · Validation", "Level I · Visual finder", "Level II · Ranking", "none survives BH"),
}
ASKS = {"es": ["¿Qué es un khipu?", "¿Qué se probó?", "¿Qué salió?"], "en": ["What is a khipu?", "What was tested?", "What came out?"]}
ASK_TARGETS = ["ch0", "ch2", "ch4"]
GLOSSARY_KEYS = (
    "khipu cordon colgante locke nudo-largo qu-kh okr visita-1549 firma bloques s1-s2 preregistro commit enmienda compatible "
    "no-evaluable nulo permutacion p-valor comparaciones-multiples bh p-global control-positivo control-negativo intervalo kfg llms-txt"
).split()
# Terms of the glossary that no visible text of the page mentions: they exist only in #glosario (declared, with the reason).
NOT_IN_TEXT = {"intervalo": "the page shows no confidence interval", "llms-txt": "the site has no llms.txt"}
NOT_IN_TEXT_RE = r"intervalo de confianza|confidence interval|llms\.txt"
ENGLISH_IN_ES = re.compile(r"\b(bins?|shuffles?|shuffled|seed|null|pipeline|overall|the|and|of|with|from|for|is|are)\b", re.I)
DOT_DECIMAL = re.compile(r"(?<![A-Za-z\d.\-:/])\d+\.\d+(?![\w.])")
COMMA_DECIMAL = re.compile(r"(?<![\d,])\d,\d{1,2}(?![\d,])")
BREAKPOINTS = [(375, 812), (1440, 900)]
LOCALES = {"es": "es-PE", "en": "en-US"}
DOI_1583 = "https://doi.org/10.18800/9786124146275.004"

results: list[tuple[str, bool, str]] = []


def check(name: str, ok: bool, detail: str = "") -> None:
    results.append((name, bool(ok), detail))
    print(f"{'PASS' if ok else 'FAIL'}  {name}" + (f"  ({detail})" if detail else ""), flush=True)


def norm(s: str) -> str:
    return re.sub(r"\s+", " ", s.replace("\u00a0", " ")).strip()


def luminance(rgb: tuple[float, float, float]) -> float:
    def ch(v: float) -> float:
        v /= 255
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4

    r, g, b = (ch(v) for v in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(a: tuple[float, float, float], b: tuple[float, float, float]) -> float:
    la, lb = luminance(a), luminance(b)
    hi, lo = max(la, lb), min(la, lb)
    return (hi + 0.05) / (lo + 0.05)


def parse_color(s: str) -> tuple[float, float, float]:
    s = s.strip()
    if s.startswith("#"):
        h = s[1:]
        if len(h) == 3:
            h = "".join(c * 2 for c in h)
        return tuple(int(h[i : i + 2], 16) for i in (0, 2, 4))  # type: ignore[return-value]
    m = re.match(r"rgba?\(([^)]+)\)", s)
    if m:
        parts = re.split(r"[,\s/]+", m.group(1).strip())
        return tuple(float(p) for p in parts[:3])  # type: ignore[return-value]
    raise ValueError(f"cannot parse color {s!r}")


def new_page(browser, lang: str, w: int, h: int, *, reduced: bool = False, theme: str | None = None, logs: list[str] | None = None):
    ctx = browser.new_context(
        viewport={"width": w, "height": h},
        locale=LOCALES[lang],
        reduced_motion="reduce" if reduced else "no-preference",
        color_scheme="dark" if theme == "dark" else "light",
    )
    page = ctx.new_page()
    if logs is not None:
        page.on("console", lambda m: logs.append(f"{m.type}: {m.text}") if m.type in ("error", "warning") else None)
        page.on("pageerror", lambda e: logs.append(f"pageerror: {e}"))
    return ctx, page


def load(page, url: str) -> None:
    page.goto(url, wait_until="load")
    page.wait_for_selector("#ch5 h2", timeout=20000)
    page.wait_for_timeout(1200)


def corpus_records(url: str) -> int:
    req = urllib.request.Request(url.rstrip("/") + "/data/corpus.json", headers={"User-Agent": "Mozilla/5.0 (verifier)"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return int(json.load(r)["records"])


# ---------------------------------------------------------------- C1
def c1(browser, url: str, n: int) -> None:
    for lang in ("es", "en"):
        for w, h in BREAKPOINTS:
            ctx, page = new_page(browser, lang, w, h)
            load(page, url)
            # Spec uiux-feedback, decision 4 and U14: the cards live in a closed <details> of the two-panel cover and lead to the level bands.
            summary_in = page.evaluate("""() => { const c = document.querySelector('.level'); const d = c && c.closest('details'); const s = d && d.querySelector('summary');
                if (!s) return false; const r = s.getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight; }""")
            page.evaluate("() => document.querySelectorAll('#cover details').forEach(d => { d.open = true; })")
            page.wait_for_timeout(200)
            data = page.evaluate(
                """() => {
                  // inside the first viewport AND not covered by the fixed header: the element is what is found at its own center
                  const inside = (e) => { if (!e) return false; const r = e.getBoundingClientRect();
                    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(r.height / 2, 12));
                    return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight && !!hit && e.contains(hit); };
                  const id = document.querySelector('.cover-id');
                  const cards = [...document.querySelectorAll('.level')];
                  return {
                    idText: id ? id.textContent : null, idIn: inside(id),
                    cards: cards.map(c => ({ text: c.textContent, inside: inside(c), main: c.dataset.main === 'true', href: c.getAttribute('href'),
                                             target: !!document.querySelector(c.getAttribute('href')) })),
                  };
                }"""
            )
            tag = f"C1 {lang} {w}px"
            check(f"{tag} identity line inside first viewport", data["idText"] is not None and data["idIn"], f"text={'present' if data['idText'] else 'missing'}")
            check(f"{tag} identity text", data["idText"] is not None and norm(data["idText"]) == IDENTITY[lang].format(n=n if lang == "en" else _fmt_es(n)), norm(data["idText"] or "")[:60])
            check(f"{tag} three level cards, and the summary that opens them inside the first viewport", len(data["cards"]) == 3 and summary_in, f"{len(data['cards'])} cards, summary inside={summary_in}")
            l3, l1, l2, limits = LEVELS[lang]
            find = lambda name: next((c for c in data["cards"] if name in norm(c["text"])), None)
            c3, c1_, c2 = find(l3), find(l1), find(l2)
            check(f"{tag} Level III is the main card, I and II are not", bool(c3 and c3["main"] and c1_ and not c1_["main"] and c2 and not c2["main"]))
            check(f"{tag} Level II shows its limit", bool(c2 and limits in norm(c2["text"])), limits)
            check(f"{tag} each card leads to a chapter that exists", all(c["target"] for c in data["cards"]) and len(data["cards"]) == 3, str([c["href"] for c in data["cards"]]))
            want = {l3: "#nivel-iii", l1: "#nivel-i", l2: "#nivel-ii"}
            got = {name: (find(name) or {}).get("href") for name in want}
            check(f"{tag} each level card leads to its own level band (U14)", got == want, str(got))
            SHOTS.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=str(SHOTS / f"c1-{lang}-{w}.png"))
            ctx.close()


def _fmt_es(n: int) -> str:
    s = str(n)
    return s if len(s) < 5 else re.sub(r"\B(?=(\d{3})+(?!\d))", "\u00a0", s)


# ---------------------------------------------------------------- C2
def c2(browser, url: str) -> None:
    for lang in ("es", "en"):
        ctx, page = new_page(browser, lang, 1440, 900)
        load(page, url)
        txt = page.evaluate("() => (document.querySelector('.cover-short') || {}).textContent || null")
        check(f"C2 {lang} short answer literal", txt is not None and norm(txt) == ANSWER[lang], (norm(txt or "")[:70]))
        labels = page.evaluate("() => [...document.querySelectorAll('.asks .ask')].map(a => a.textContent.trim())")
        check(f"C2 {lang} three question buttons", labels == ASKS[lang], str(labels))
        for i, target in enumerate(ASK_TARGETS):
            page.evaluate("window.scrollTo(0, 0)")
            page.wait_for_timeout(300)
            btns = page.query_selector_all(".asks .ask")
            if len(btns) != 3:
                check(f"C2 {lang} button {i + 1} navigates to #{target}", False, "buttons missing")
                continue
            btns[i].click()
            page.wait_for_timeout(1500)
            r = page.evaluate(
                """(t) => { const e = document.getElementById(t); const b = e.getBoundingClientRect();
                           return { hash: location.hash, top: b.top, bottom: b.bottom, vh: innerHeight } }""",
                target,
            )
            check(f"C2 {lang} button {i + 1} navigates to #{target}", r["hash"] == f"#{target}" and r["top"] < r["vh"] * 0.6 and r["bottom"] > 0, str(r))
        ctx.close()


# ---------------------------------------------------------------- C3
def external_links_alive(hrefs: list[str]) -> list[str]:
    bad = []
    for h in sorted(set(hrefs)):
        ok = False
        for method in ("HEAD", "GET"):
            try:
                req = urllib.request.Request(h, method=method, headers={"User-Agent": "Mozilla/5.0 (verifier)"})
                with urllib.request.urlopen(req, timeout=25) as r:
                    ok = r.status < 400
            except Exception:
                ok = False
            if ok:
                break
        if not ok:
            bad.append(h)
    return bad


def c3(browser, url: str) -> None:
    for lang, w, h in (("es", 1440, 900), ("en", 375, 812)):
        ctx, page = new_page(browser, lang, w, h)
        load(page, url)
        g = page.evaluate(
            """() => ({
                ids: [...document.querySelectorAll('#glosario .gloss-item')].map(i => i.id.replace(/^g-/, '')),
                empty: [...document.querySelectorAll('#glosario .gloss-item')].filter(i => !i.querySelector('dt').textContent.trim() || !i.querySelector('dd').textContent.trim() || !i.querySelector('a')).length,
                badInternal: [...document.querySelectorAll('#glosario a[href^="#"]')].filter(a => !document.querySelector(a.getAttribute('href'))).length,
                external: [...document.querySelectorAll('#glosario a[href^="http"]')].map(a => a.href),
                defs: Object.fromEntries([...document.querySelectorAll('#glosario .gloss-item')].map(i => [i.id.replace(/^g-/, ''), i.querySelector('dd').textContent.trim()])),
            })"""
        )
        check(f"C3 {lang} #glosario holds the 27 terms", len(g["ids"]) == 27 and sorted(g["ids"]) == sorted(GLOSSARY_KEYS), f"{len(g['ids'])} terms")
        check(f"C3 {lang} every term has name, definition and a link; internal links resolve", len(g["ids"]) > 0 and g["empty"] == 0 and g["badInternal"] == 0, f"empty={g['empty']} badInternal={g['badInternal']}")
        too_long = [k for k, v in g["defs"].items() if len(v) > 300]
        check(f"C3 {lang} definitions are short", not too_long, str(too_long))
        # The 27 terms: every one is a popover button at its first appearance, except the ones that appear in no visible text.
        every = set(page.evaluate("() => [...document.querySelectorAll('button.term')].map(b => b.dataset.term)"))
        absent = page.evaluate(
            """(re) => { const m = document.querySelector('main').cloneNode(true); m.querySelector('#glosario')?.remove();
                         return new RegExp(re, 'i').test(m.textContent) }""",
            NOT_IN_TEXT_RE,
        )
        check(f"C3 {lang} the {len(NOT_IN_TEXT)} terms without a mention in the text are only in #glosario (declared: {', '.join(sorted(NOT_IN_TEXT))})", not absent and not (every & set(NOT_IN_TEXT)), f"mentioned={absent}")
        required = set(GLOSSARY_KEYS) - set(NOT_IN_TEXT)
        check(f"C3 {lang} all {len(required)} other terms are wrapped at their first appearance", required <= every, f"missing={sorted(required - every)}")
        failures = []
        tested = 0
        # Spec uiux-feedback U3: the explanatory layers start hidden and the header switch shows them; turn it on with a real click.
        toggle = page.query_selector("button[data-extra-toggle]")
        if toggle and toggle.get_attribute("aria-pressed") != "true":
            toggle.click()
            page.wait_for_timeout(200)
        # Spec uiux-feedback U1/U7: references and timeline sit behind closed <details>; open them, as the closed tabs below.
        page.evaluate("() => document.querySelectorAll('main details').forEach(d => { d.open = true; })")
        page.wait_for_timeout(200)
        tabs = page.query_selector_all("[role=tab]")
        for step in range(len(tabs) + 1):
            if step:  # a closed tab holds terms that are hidden until it opens: open each one in turn
                tabs[step - 1].evaluate("e => e.scrollIntoView({ block: 'center', behavior: 'instant' })")
                tabs[step - 1].click()
                page.wait_for_timeout(200)
            handles = [h for h in page.query_selector_all("button.term:not([data-tested])") if h.bounding_box()]
            for btn in handles:
                key = btn.get_attribute("data-term")
                btn.evaluate("e => { e.dataset.tested = '1'; e.scrollIntoView({ block: 'center', behavior: 'instant' }) }")
                btn.focus()
                page.keyboard.press("Enter")
                page.wait_for_timeout(120)
                opened = page.evaluate("() => { const p = document.querySelector(':popover-open'); return p ? { id: p.id, text: p.textContent } : null }")
                target = btn.get_attribute("popovertarget")
                described = btn.get_attribute("aria-describedby")
                tested += 1
                if not opened or opened["id"] != target or described != target or len(opened["text"].strip()) < 20:
                    failures.append(f"{key}: open={opened and opened['id']}")
                    page.keyboard.press("Escape")
                    continue
                page.keyboard.press("Escape")
                page.wait_for_timeout(120)
                after = page.evaluate("() => ({ open: !!document.querySelector(':popover-open'), focus: document.activeElement && document.activeElement.dataset.term || null })")
                if after["open"] or after["focus"] != key:
                    failures.append(f"{key}: after Esc {after}")
        # Spec uiux-feedback U1: the onboarding shows one card at a time; step every deck with its Next button and test what appears.
        for tab_i in range(len(tabs) or 1):
            if tabs:
                tabs[tab_i].evaluate("e => e.scrollIntoView({ block: 'center', behavior: 'instant' })")
                tabs[tab_i].click()
                page.wait_for_timeout(200)
            for _ in range(12):
                nxt = [b for b in page.query_selector_all("[data-onboard-next]") if b.bounding_box() and not b.is_disabled() and b.get_attribute("aria-disabled") != "true"]
                if not nxt:
                    break
                nxt[0].evaluate("e => e.scrollIntoView({ block: 'center', behavior: 'instant' })")
                nxt[0].click()
                page.wait_for_timeout(200)
                for btn in [h for h in page.query_selector_all("button.term:not([data-tested])") if h.bounding_box()]:
                    key = btn.get_attribute("data-term")
                    btn.evaluate("e => { e.dataset.tested = '1'; e.scrollIntoView({ block: 'center', behavior: 'instant' }) }")
                    btn.focus()
                    page.keyboard.press("Enter")
                    page.wait_for_timeout(120)
                    opened = page.evaluate("() => { const p = document.querySelector(':popover-open'); return p ? { id: p.id, text: p.textContent } : null }")
                    target = btn.get_attribute("popovertarget")
                    tested += 1
                    if not opened or opened["id"] != target or btn.get_attribute("aria-describedby") != target or len(opened["text"].strip()) < 20:
                        failures.append(f"{key}: open={opened and opened['id']}")
                    page.keyboard.press("Escape")
                    page.wait_for_timeout(120)
                    after = page.evaluate("() => ({ open: !!document.querySelector(':popover-open'), focus: document.activeElement && document.activeElement.dataset.term || null })")
                    if after["open"] or after["focus"] != key:
                        failures.append(f"{key}: after Esc {after}")
        total = page.evaluate("() => document.querySelectorAll('button.term').length")
        check(f"C3 {lang} every popover button (hidden tabs included) opens with Enter and closes with Esc, focus returns", not failures and tested == total and total > 0, "; ".join(failures[:4]) or f"{tested} of {total} buttons tested")
        if lang == "es":
            bad = external_links_alive(g["external"])
            check("C3 external 'go deeper' links answer 200/3xx", bool(g["external"]) and not bad, f"{len(set(g['external']))} links; bad={bad}")
        ctx.close()


# ---------------------------------------------------------------- C4
def c4(browser, url: str) -> None:
    for lang in ("es", "en"):
        ctx, page = new_page(browser, lang, 1440, 900)
        load(page, url)
        r = page.evaluate(
            """() => [0,1,2,3,4,5].map(n => { const p = document.querySelector('#ch' + n + ' .matters'); return p ? p.textContent.trim() : '' })"""
        )
        check(f"C4 {lang} six 'why does it matter?' blocks, one per chapter 0-5", all(len(x) > 40 for x in r), str([len(x) for x in r]))
        ctx.close()


# ---------------------------------------------------------------- 1583
def t1583(browser, url: str) -> None:
    for lang in ("es", "en"):
        ctx, page = new_page(browser, lang, 1440, 900)
        load(page, url)
        r = page.evaluate(
            """() => { const li = [...document.querySelectorAll('.timeline li')].find(l => l.querySelector('.tl-year').textContent.trim() === '1583');
                       if (!li) return null; const a = li.querySelector('.ref a');
                       return { text: li.querySelector('.tl-text').textContent, cite: a ? a.textContent : '', href: a ? a.href : '' } }"""
        )
        want = {
            "es": "A partir del Tercer Concilio Limense (1583) hay menos referencias a khipus; la prohibición que se le atribuye no fue universal.",
            "en": "After the Third Council of Lima (1583) references to khipus become scarcer; the ban attributed to it was not universal.",
        }[lang]
        ok = bool(r) and norm(r["text"]) == want and r["href"] == DOI_1583 and "Brokaw" in r["cite"] and "2013" in r["cite"] and DOI_1583 in r["cite"]
        check(f"1583 {lang} milestone shows its citation with the DOI", ok, "milestone missing" if not r else r["href"])
        r = page.evaluate(
            """() => { const li = [...document.querySelectorAll('.timeline li')].find(l => l.querySelector('.tl-year').textContent.trim() === '1549');
                       if (!li) return null; return { text: li.querySelector('.tl-text').textContent,
                         refs: [...li.querySelectorAll('.ref')].map(p => ({ text: p.textContent, href: (p.querySelector('a') || {}).href || null })) } }"""
        )
        start = {"es": "En 1549, una visita colonial a los chupaychos de Huánuco registró los servicios que prestaban al Inca. El modelo del reto lee ese registro en dos bloques:", "en": "In 1549 a colonial inspection of the Chupaychu of Huánuco recorded the services they rendered to the Inca. The challenge model reads that record as two blocks:"}[lang]
        dois = [x["href"] for x in (r or {"refs": []})["refs"] if x["href"] and "doi.org" in x["href"]]
        ok = bool(r) and norm(r["text"]).startswith(start) and len(r["refs"]) == 4 and dois == ["https://doi.org/10.22199/issn.0718-1043-2019-0001", "https://doi.org/10.2307/481802"] and any("Mori" in x["text"] and not x["href"] for x in r["refs"]) and all(d.replace("https://", "") in " ".join(x["text"] for x in r["refs"]) for d in dois)
        check(f"1549 {lang} milestone shows its citations with the DOIs", ok, "milestone missing" if not r else str(dois))
        ctx.close()


# ---------------------------------------------------------------- C5
SWEEP_JS = """() => {
  const skip = '.ref, .sources, script, style, canvas, i[lang="en"]';
  const out = [];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) {
    const p = n.parentElement;
    if (!p || p.closest(skip)) continue;
    const t = n.nodeValue.replace(/\\s+/g, ' ').trim();
    if (t) out.push(t);
  }
  return out;
}"""


def c5(browser, url: str) -> None:
    ctx, page = new_page(browser, "es", 1440, 900)
    load(page, url)
    texts = page.evaluate(SWEEP_JS)
    words = sorted({m.group(0).lower() for t in texts for m in ENGLISH_IN_ES.finditer(t)})
    check("C5 es: no English words in the visible text", not words, str(words))
    dots = sorted({m.group(0) for t in texts for m in DOT_DECIMAL.finditer(t)})
    check("C5 es: decimals use a comma, never a dot", not dots, str(dots[:8]))
    blob = " ".join(texts)
    check("C5 es: the figures are written with commas (0,30 and 6,1 %)", "0,30" in blob and "6,1 %" in blob and re.search(r"p 0,\d{4}", blob) is not None)
    check("C5 es: <html lang>", page.evaluate("document.documentElement.lang") == "es")
    ctx.close()
    ctx, page = new_page(browser, "en", 1440, 900)
    load(page, url)
    texts = page.evaluate(SWEEP_JS)
    commas = sorted({m.group(0) for t in texts for m in COMMA_DECIMAL.finditer(t)})
    check("C5 en: decimals use a dot, never a comma", not commas, str(commas[:8]))
    blob = " ".join(texts)
    check("C5 en: the figures are written with dots (0.30 and 6.1 %)", "0.30" in blob and "6.1 %" in blob)
    ctx.close()


# ---------------------------------------------------------------- C6
def c6(browser, url: str) -> None:
    for theme in ("light", "dark"):
        ctx, page = new_page(browser, "es", 1440, 900, theme=theme)
        load(page, url)
        page.evaluate("t => { document.documentElement.dataset.theme = t === 'dark' ? 'dark' : 'light'; }", theme)
        page.evaluate("() => document.querySelectorAll('#cover details').forEach(d => { d.open = true; })")
        page.wait_for_timeout(300)
        page.keyboard.press("Tab")
        got = page.evaluate(
            """() => {
              const cs = getComputedStyle(document.documentElement);
              const v = (n) => cs.getPropertyValue(n).trim();
              const targets = ['.ask', '.level', '.tab', 'button.term', '.gl-link', '.seg button'];
              const rings = {};
              for (const sel of targets) {
                const e = document.querySelector(sel); if (!e) continue;
                e.focus({ focusVisible: true });
                const o = getComputedStyle(e);
                rings[sel] = { color: o.outlineColor, width: o.outlineWidth, style: o.outlineStyle, vis: e.matches(':focus-visible') };
                e.blur();
              }
              return { w: ['--w1','--w2','--w3','--w4','--w5','--bg','--card','--surface','--purple-soft'].map(k => [k, v(k)]), rings };
            }"""
        )
        worst = 99.0
        detail = []
        check(f"C6 {theme}: the new controls can be focused (ring measured on at least 4 kinds)", len(got["rings"]) >= 4, str(list(got["rings"])))
        for sel, ring in got["rings"].items():
            if ring["style"] == "none" or ring["width"] in ("0px", ""):
                check(f"C6 {theme} focus ring present on {sel}", False, str(ring))
                continue
            rc = parse_color(ring["color"])
            for name, val in got["w"]:
                try:
                    bg = parse_color(val)
                except ValueError:
                    continue
                c = contrast(rc, bg)
                if name in ("--w1", "--w2", "--w3", "--w4", "--w5") or sel in (".level", ".ask", ".tab"):
                    worst = min(worst, c)
                    if c < 3:
                        detail.append(f"{sel} on {name}: {c:.2f}")
        check(f"C6 {theme}: focus ring contrast >= 3:1 on --w1..--w5 (and cards)", worst >= 3 and not detail, f"min {worst:.2f}; {detail[:3]}")
        ctx.close()


# ---------------------------------------------------------------- C7
def c7(browser, url: str) -> None:
    SHOTS.mkdir(parents=True, exist_ok=True)
    ctx, page = new_page(browser, "es", 1440, 900)
    load(page, url)
    info = page.evaluate(
        """() => { const s = document.querySelector('canvas.spine'); const m = document.querySelector('main');
                   return { spine: !!s, spineZ: s ? getComputedStyle(s).zIndex : null, spinePos: s ? getComputedStyle(s).position : null,
                            mainZ: getComputedStyle(m).zIndex, mainPos: getComputedStyle(m).position, spineOpacity: s ? getComputedStyle(s).opacity : null } }"""
    )
    behind = info["spine"] and info["spineZ"] != "auto" and int(info["spineZ"]) < int(info["mainZ"])
    check("C7 the cord spine is painted behind the text (z-index below main)", behind, str(info))
    ys = page.evaluate("() => ['ch1','ch3','ch5'].map(id => document.getElementById(id).getBoundingClientRect().top + scrollY)")
    for i, y in enumerate(ys):
        page.evaluate("y => window.scrollTo(0, y - 80)", y)
        page.wait_for_timeout(3000)
        boxes = page.evaluate(
            """() => [...document.querySelectorAll('main h1, main h2, .lede, .matters, .cover-short')].map(e => e.getBoundingClientRect())
                       .filter(r => r.width > 40 && r.height > 8 && r.top >= 70 && r.bottom <= innerHeight).map(r => [r.left, r.top, r.right, r.bottom])"""
        )
        shot = page.screenshot()
        Image.open(io.BytesIO(shot)).save(SHOTS / f"c7-mid-{i + 1}.png")
        on = Image.open(io.BytesIO(shot)).convert("L")
        page.wait_for_timeout(250)
        on2 = Image.open(io.BytesIO(page.screenshot())).convert("L")  # a second shot with the spine shown: what moves by itself is not the spine
        page.evaluate("document.querySelector('canvas.spine').style.visibility = 'hidden'")
        page.wait_for_timeout(250)
        off = Image.open(io.BytesIO(page.screenshot())).convert("L")
        page.evaluate("document.querySelector('canvas.spine').style.visibility = ''")
        dark = diff = 0
        for l, t, r, b in boxes:
            box = (int(l), int(t), int(r), int(b))
            a, a2, c = on.crop(box), on2.crop(box), off.crop(box)
            for x in range(a.width):
                for yy in range(a.height):
                    if c.getpixel((x, yy)) < 90 and abs(a.getpixel((x, yy)) - a2.getpixel((x, yy))) <= 25:  # pixels that move on their own are left out
                        dark += 1
                        diff += abs(a.getpixel((x, yy)) - c.getpixel((x, yy))) > 25
        check(f"C7 mid-scroll point {i + 1}: text pixels are identical with the spine shown or hidden (cords never cover the text)", dark > 200 and diff / max(dark, 1) < 0.005, f"{diff}/{dark} dark text pixels changed in {len(boxes)} text boxes")
    ctx.close()


# ---------------------------------------------------------------- C8 (browser part)
def c8(browser, url: str) -> None:
    for lang in ("es", "en"):
        for theme in ("light", "dark"):
            for w, h in BREAKPOINTS:
                logs: list[str] = []
                ctx, page = new_page(browser, lang, w, h, theme=theme, logs=logs)
                load(page, url)
                page.evaluate("t => { document.documentElement.dataset.theme = t; }", theme)
                page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
                page.wait_for_timeout(600)
                r = page.evaluate(
                    """() => ({ over: document.documentElement.scrollWidth > innerWidth,
                        small: [...document.querySelectorAll('#cover a, #cover button, .term, .gloss-pop a, #glosario a, .foot-link a')]
                                 .filter(e => { const r = e.getBoundingClientRect(); return r.height > 0 && r.height < 43.5; }).map(e => e.textContent.trim().slice(0, 30)) })"""
                )
                tag = f"C8 {lang} {theme} {w}px"
                check(f"{tag} console clean", not logs, str(logs[:2]))
                if w == 375:
                    check(f"{tag} no horizontal scroll", not r["over"])
                check(f"{tag} new controls >= 44 px", not r["small"], str(r["small"][:3]))
                ctx.close()
    ctx, page = new_page(browser, "es", 375, 812, reduced=True)
    load(page, url)
    r = page.evaluate(
        """() => ({ rv: document.documentElement.classList.contains('rv'),
                    spine: !!document.querySelector('canvas.spine') && getComputedStyle(document.querySelector('canvas.spine')).display !== 'none',
                    coverVisible: (() => { const e = document.querySelector('.cover-short'); return !!e && getComputedStyle(e).opacity === '1'; })(),
                    whyVisible: (() => { const e = document.querySelector('#ch2 .matters'); return !!e && getComputedStyle(e).opacity === '1'; })() })"""
    )
    check("C8 prefers-reduced-motion: no entrance choreography, no spine, content visible", not r["rv"] and not r["spine"] and r["coverVisible"] and r["whyVisible"], str(r))
    ctx.close()


# ---------------------------------------------------------------- C8 (repository part)
def sh(cmd: list[str] | str, cwd: Path, shell: bool = False, env: dict | None = None) -> subprocess.CompletedProcess:
    import os

    e = dict(os.environ)
    if env:
        e.update(env)
    return subprocess.run(cmd, cwd=cwd, shell=shell, capture_output=True, text=True, encoding="utf-8", errors="replace", env=e)


def c8_repo(base_tests: int, base_pytest: int) -> None:
    web = ROOT / "web"
    r = sh("npm test", web, shell=True)
    m = re.search(r"Tests\s+(\d+) passed", r.stdout + r.stderr)
    n = int(m.group(1)) if m else 0
    check("C8 npm test >= current count and green", r.returncode == 0 and n >= base_tests, f"{n} passed (base {base_tests})")
    r = sh("npm run build", web, shell=True)
    check("C8 npm run build", r.returncode == 0, (r.stdout + r.stderr)[-120:].replace("\n", " ") if r.returncode else "ok")
    r = sh("npm audit --audit-level=high", web, shell=True)
    check("C8 npm audit --audit-level=high", r.returncode == 0, (r.stdout + r.stderr)[-80:].replace("\n", " "))
    r = sh([sys.executable, "-m", "pytest", "-q"], ROOT)
    m = re.search(r"(\d+) passed", r.stdout)
    p = int(m.group(1)) if m else 0
    check("C8 python -m pytest -q does not drop", r.returncode == 0 and p >= base_pytest, f"{p} passed (base {base_pytest})")
    r = sh(["git", "diff", BASE, "--", "web/public/_headers"], ROOT)
    check("C8 _headers unchanged", r.returncode == 0 and not r.stdout.strip())
    r = sh(["git", "diff", BASE, "--", "web/package.json", "web/package-lock.json"], ROOT)
    check("C8 no new dependencies (package.json and lock unchanged)", r.returncode == 0 and not r.stdout.strip())
    r = sh(["sh", "scripts/check_public.sh"], ROOT, env={"CHECK_LOG_RANGE": f"{BASE}..HEAD"})
    check("C8 check_public.sh", "RESULT: PASS" in r.stdout, r.stdout.strip().splitlines()[-1] if r.stdout.strip() else r.stderr[-80:])


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", required=True)
    ap.add_argument("--browser", default="chromium", choices=["chromium", "firefox", "webkit"])
    ap.add_argument("--full", action="store_true", help="also run the repository commands of C8")
    ap.add_argument("--base-tests", type=int, default=108)
    ap.add_argument("--base-pytest", type=int, default=293)
    a = ap.parse_args()
    url = a.url.rstrip("/") + "/"
    n = corpus_records(url)
    with sync_playwright() as p:
        browser = getattr(p, a.browser).launch()
        for fn in (c1, c2, c3, c4, t1583, c5, c6, c7, c8):
            try:
                if fn is c1:
                    c1(browser, url, n)
                else:
                    fn(browser, url)
            except Exception as e:  # a crash is a failure of that criterion, never a silent skip
                check(f"{fn.__name__.upper()} crashed", False, f"{type(e).__name__}: {str(e)[:160]}")
        browser.close()
    if a.full:
        c8_repo(a.base_tests, a.base_pytest)
    bad = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(bad)} passed, {len(bad)} failed")
    print("RESULT: PASS" if not bad else "RESULT: FAIL")
    return 0 if not bad else 1


if __name__ == "__main__":
    sys.exit(main())
