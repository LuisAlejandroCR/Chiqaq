# browser_sweep.py: loads the built explorer (vite preview) in Chromium, Firefox and WebKit at 375 and
# 1440 px and checks: no console errors, no horizontal scroll, chapters 0-5 and the search present.
# Usage: python scripts/browser_sweep.py [base_url]. Needs `pip install playwright` and the browsers.
# Ends with RESULT: PASS or FAIL; a browser that cannot launch is reported as SKIPPED and fails the run.
import sys

from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4173/"
WIDTHS = (375, 1440)
CHAPTERS = [f"#ch{i}" for i in range(6)]
SEARCH = ["#search", 'form[role="search"] input[type="search"]']


def check(page, errors):
    problems = []
    page.goto(BASE, wait_until="networkidle")
    page.wait_for_timeout(1500)
    if errors:
        problems.append(f"console/page errors: {errors[:3]}")
    over = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
    if over > 0:
        problems.append(f"horizontal scroll: {over}px")
    for sel in CHAPTERS + SEARCH:
        if page.locator(sel).count() == 0:
            problems.append(f"missing {sel}")
    for i in range(6):
        if not page.locator(f"#ch{i}").inner_html().strip():
            problems.append(f"#ch{i} empty")
    return problems


def main():
    failed = False
    with sync_playwright() as pw:
        for name in ("chromium", "firefox", "webkit"):
            try:
                browser = getattr(pw, name).launch()
            except Exception as exc:  # browser not installed
                print(f"{name}: SKIPPED ({str(exc).splitlines()[0]})")
                failed = True
                continue
            for width in WIDTHS:
                ctx = browser.new_context(viewport={"width": width, "height": 900})
                page = ctx.new_page()
                errors = []
                page.on("console", lambda m, e=errors: e.append(m.text) if m.type == "error" else None)
                page.on("pageerror", lambda x, e=errors: e.append(str(x)))
                try:
                    problems = check(page, errors)
                except Exception as exc:  # timeout, navigation failure
                    problems = [f"{type(exc).__name__}: {str(exc).splitlines()[0]}"]
                print(f"{name} {width}px: {'PASS' if not problems else 'FAIL ' + '; '.join(problems)}")
                failed = failed or bool(problems)
                ctx.close()
            browser.close()
    print("RESULT: FAIL" if failed else "RESULT: PASS")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
