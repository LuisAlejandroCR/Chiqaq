# export.py: turns a record and its evaluation into the khipu view of the contract (one per
# segmentation) and writes web/public/data/*.json plus summary.json with the three baskets.
import json
import re
from collections import Counter

from .rule import COMPATIBLE, NOT_COMPATIBLE, NOT_EVALUABLE

COLOR_RE = re.compile(r"^[A-Za-z0-9]+([:|][A-Za-z0-9]+)*$")
BASKETS = (COMPATIBLE, NOT_COMPATIBLE, NOT_EVALUABLE)


def contract_color(raw):
    """The pattern as recorded, with whitespace removed; null when it does not fit the contract."""
    if raw is None:
        return None
    pattern = re.sub(r"\s+", "", raw)
    return pattern if COLOR_RE.match(pattern) else None


def rgb_of(color, catalog):
    """One triple, or one triple per component for multi-color cords; null if any code is unknown."""
    if color is None:
        return None
    triples = [catalog.get(code) for code in re.split(r"[:|]", color)]
    if any(t is None for t in triples):
        return None
    return triples[0] if len(triples) == 1 else triples


def group_ranges(groups, orders, cords_sum_values):
    return [{"from": orders[a], "to": orders[b], "sum": cords_sum_values(a, b)} for a, b in groups]


def view_orders(cords):
    """Recorded orders when strictly increasing and positive; otherwise the 1-based position."""
    orders = [c.order for c in cords]
    if all(o is not None and o >= 1 for o in orders) and all(b > a for a, b in zip(orders, orders[1:])):
        return orders
    return list(range(1, len(cords) + 1))


def build_view(quipu_id, kh, cords, evaluation, segmentation, catalog):
    """The contract view of one record under one segmentation. score, null and rank stay null."""
    verdict = evaluation.s1 if segmentation == "S1" else evaluation.s2
    orders = view_orders(cords)

    def seg_index(groups):
        index = {}
        for k, (a, b) in enumerate(groups, start=1):
            for i in range(a, b + 1):
                index[i] = k
        return index

    s1_of, s2_of = seg_index(evaluation.s1_groups), seg_index(evaluation.s2_groups)

    def total(a, b):
        values = [cords[i].value for i in range(a, b + 1)]
        return None if None in values else sum(values)

    out_cords = []
    for i, c in enumerate(cords):
        color = contract_color(c.color)
        rgb = c.rgb if c.rgb is not None else rgb_of(color, catalog)
        out_cords.append({
            "order": orders[i], "color": color, "rgb": rgb if color is not None else None,
            "value": c.value, "group_s1": s1_of.get(i), "group_s2": s2_of.get(i),
        })
    groups = [{"seg": "S1", **g} for g in group_ranges(evaluation.s1_groups, orders, total)]
    groups += [{"seg": "S2", **g} for g in group_ranges(evaluation.s2_groups, orders, total)]
    return {
        "id": quipu_id, "kh": kh, "status": verdict.status, "reason": verdict.reason,
        "segmentation": segmentation, "cords": out_cords, "groups": groups,
        "score": None, "null": None, "rank": None, "placeholder": False,
    }


def view_name(view):
    stem = view["id"] if view["kh"] is None else f"{view['id']}-{view['kh']}"
    return f"{stem}.{view['segmentation']}.json"


def write_view(out_dir, view):
    path = out_dir / view_name(view)
    path.write_text(json.dumps(view, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return path


def summarize(results, control, source):
    """Baskets per segmentation, not_evaluable reasons and strong count. `results` are
    (record, evaluation) pairs of the corpus; the control is reported apart."""
    summary = {"source": source, "records": len(results), "segmentations": {}, "strong": 0, "control": control}
    for seg in ("S1", "S2"):
        verdicts = [(e.s1 if seg == "S1" else e.s2) for _, e in results]
        baskets = Counter(v.status for v in verdicts)
        summary["segmentations"][seg] = {
            **{b: baskets.get(b, 0) for b in BASKETS},
            "not_evaluable_reasons": dict(sorted(Counter(v.reason for v in verdicts if v.status == NOT_EVALUABLE).items())),
        }
    summary["strong"] = sum(e.strong for _, e in results)
    return summary


def basket_lines(summary):
    lines = []
    for seg, data in summary["segmentations"].items():
        lines.append(f"{seg}: compatible={data[COMPATIBLE]} not_compatible={data[NOT_COMPATIBLE]} "
                     f"not_evaluable={data[NOT_EVALUABLE]} reasons={data['not_evaluable_reasons']}")
    lines.append(f"strong={summary['strong']} of {summary['records']} records")
    return lines
