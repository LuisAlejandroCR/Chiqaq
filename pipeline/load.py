# load.py: reads level-1 cords per record from the Medium database (or from a contract view) as
# plain Cord tuples. Null values and null colors stay None; nothing is coerced to 0.
import json
import sqlite3
from dataclasses import dataclass
from typing import Optional


@dataclass(frozen=True)
class Cord:
    order: int
    color: Optional[str]
    value: Optional[int]
    group_id: Optional[int]
    rgb: object = None  # optional passthrough (control fixture only)


@dataclass(frozen=True)
class Record:
    quipu_id: str
    record_index: int
    kh: Optional[str]
    cords: tuple


def cord_from_row(recorded_order, color_pattern, color_status, total_value, value_status, group_id):
    """Apply the value rule and the color rule of PREREGISTRO.md section 1."""
    value = total_value if value_status == "available" else None
    color = color_pattern if color_status == "complete" and color_pattern else None
    return Cord(recorded_order, color, value, group_id)


def load_records(db_path):
    """All (quipu_id, record_index) records of the inventory, level-1 cords sorted by
    recorded_order then cord_id. Records without level-1 cords come back with no cords."""
    con = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
    try:
        khs = {}
        for quipu_id, okr_ids in con.execute("SELECT quipu_id, okr_ids FROM quipu ORDER BY quipu_id"):
            for i, kh in enumerate(json.loads(okr_ids), start=1):
                khs[(quipu_id, i)] = kh
        rows = {}
        query = (
            "SELECT quipu_id, record_index, recorded_order, color_pattern, color_status, "
            "total_value, value_status, okr_group_id FROM cord WHERE okr_level = 1 "
            "ORDER BY quipu_id, record_index, recorded_order, cord_id"
        )
        for qid, idx, order, pattern, cstatus, total, vstatus, gid in con.execute(query):
            rows.setdefault((qid, idx), []).append(cord_from_row(order, pattern, cstatus, total, vstatus, gid))
            khs.setdefault((qid, idx), None)
    finally:
        con.close()
    return [Record(q, i, kh, tuple(rows.get((q, i), ()))) for (q, i), kh in sorted(khs.items())]


def cords_from_view(view):
    """Cords of a contract view; group_s1 plays the role of okr_group_id."""
    return tuple(Cord(c["order"], c["color"], c["value"], c["group_s1"], c["rgb"]) for c in view["cords"])


def load_catalog(csv_path):
    """Ascher code -> RGB triple (0..255) from okr_ascher_color_dc.csv."""
    import csv

    catalog = {}
    with open(csv_path, encoding="utf-8-sig", newline="") as fh:
        for row in csv.DictReader(fh):
            code = row["AS_COLOR_CD"].strip()
            catalog[code] = [round(float(row[k]) * 255) for k in ("R_DEC", "G_DEC", "B_DEC")]
    return catalog
