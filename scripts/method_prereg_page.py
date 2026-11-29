#!/usr/bin/env python3
# method_prereg_page.py: writes web/public/PREREGISTRO.html (a verbatim copy of PREREGISTRO.md with stable anchors) and the
# other public copies the method section links to (LICENSE.txt, the digitization priority JSON). The repository is private,
# so the page cannot link to GitHub; web/tests/method.test.ts fails when any copy drifts from its source.
# Run: python scripts/method_prereg_page.py
from __future__ import annotations

import argparse
import html
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PUB = ROOT / "web" / "public"

SPECIAL = [
    (re.compile(r"^- \*\*Score\.\*\*"), "section-6-score"),
    (re.compile(r"^- \*\*Negative, synthetic\.\*\*"), "section-7-negative"),
    (re.compile(r"^\*\*Figure cited from now on\.\*\*"), "erratum-1-figures"),
]


def anchor_for(line: str, state: dict) -> str | None:
    m = re.match(r"^## (\d+)\. ", line)
    if m:
        state["amend"] = None
        return f"section-{m.group(1)}"
    for head, aid in (("## Open issues", "open-issues"), ("## Amendments", "amendments"), ("## Errata", "errata")):
        if line.startswith(head):
            state["amend"] = None
            return aid
    m = re.match(r"^\*\*Amendment (\d+)[:.]", line)
    if m:
        state["amend"] = m.group(1)
        return f"amendment-{m.group(1)}"
    m = re.match(r"^\*\*Erratum (\d+)", line)
    if m:
        state["amend"] = None
        state["erratum"] = m.group(1)
        return f"erratum-{m.group(1)}"
    m = re.match(r"^\*\*([A-E])\. ", line)
    if m and state["amend"]:
        return f"amendment-{state['amend']}-{m.group(1).lower()}"
    for rx, aid in SPECIAL:
        if rx.match(line):
            return aid
    if re.match(r"^\s*- \*\*Negative control of section 7: FAILED\.\*\*", line):
        return "amendment-1-control"
    return None


def build() -> str:
    src = (ROOT / "PREREGISTRO.md").read_text(encoding="utf-8")
    state: dict = {"amend": None}
    seen: set[str] = set()
    out = []
    for line in src.split("\n"):
        aid = anchor_for(line, state)
        esc = html.escape(line, quote=False)
        if aid and aid not in seen:
            seen.add(aid)
            esc = f'<span id="{aid}" class="anchor"></span>{esc}'
        out.append(esc)
    body = "\n".join(out)
    return (
        "<!doctype html>\n"
        '<html lang="en">\n<head>\n<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
        "<title>PREREGISTRO.md (copy)</title>\n"
        '<link rel="stylesheet" href="prereg-copy.css">\n</head>\n<body>\n<main>\n'
        '<p class="note">Copia sin cambios de PREREGISTRO.md, con anclas para enlazar. / Unchanged copy of PREREGISTRO.md, with anchors for linking. '
        '<a href="./">Chiqaq</a></p>\n'
        f'<pre id="text">{body}</pre>\n</main>\n</body>\n</html>\n'
    )


CSS = """/* prereg-copy.css: styles of the PREREGISTRO.html copy (served by the site, same-origin only so the CSP stays as it is). */
:root { color-scheme: light dark; }
body { margin: 0; font: 16px/1.5 ui-monospace, 'Cascadia Mono', Consolas, monospace; background: Canvas; color: CanvasText; }
main { max-width: 100ch; margin: 0 auto; padding: 16px; }
.note { font-family: system-ui, sans-serif; margin: 0 0 16px; }
.note a { display: inline-block; min-height: 44px; line-height: 44px; }
pre { white-space: pre-wrap; overflow-wrap: anywhere; margin: 0; }
.anchor { scroll-margin-top: 16px; }
"""


def main() -> None:
    ap = argparse.ArgumentParser(
        description="Regenerate the copies the method section links to: web/public/PREREGISTRO.html (anchors added), "
        "prereg-copy.css, LICENSE.txt and amendment-3/prioridad_digitalizacion_out.json. Without --help it rewrites those files."
    )
    ap.parse_args()
    PUB.mkdir(parents=True, exist_ok=True)
    (PUB / "PREREGISTRO.html").write_text(build(), encoding="utf-8", newline="\n")
    (PUB / "prereg-copy.css").write_text(CSS, encoding="utf-8", newline="\n")
    shutil.copyfile(ROOT / "LICENSE", PUB / "LICENSE.txt")
    (PUB / "amendment-3").mkdir(exist_ok=True)
    shutil.copyfile(ROOT / "docs/amendment-3/prioridad_digitalizacion_out.json", PUB / "amendment-3/prioridad_digitalizacion_out.json")
    ids = re.findall(r'id="([^"]+)" class="anchor"', (PUB / "PREREGISTRO.html").read_text(encoding="utf-8"))
    print(len(ids), "anchors:", ", ".join(ids))


if __name__ == "__main__":
    main()
