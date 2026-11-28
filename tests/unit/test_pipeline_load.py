# test_pipeline_load.py: unit tests of pipeline/load.py on a tiny SQLite built in a temp dir.
import sqlite3

from pipeline.load import cord_from_row, load_catalog, load_records


def build_db(path):
    con = sqlite3.connect(path)
    con.executescript("""
        CREATE TABLE quipu (quipu_id TEXT PRIMARY KEY, okr_ids TEXT NOT NULL);
        CREATE TABLE cord (cord_id TEXT PRIMARY KEY, quipu_id TEXT, record_index INTEGER, recorded_order INTEGER,
            total_value INTEGER, color_pattern TEXT, value_status TEXT, color_status TEXT, okr_level INTEGER,
            okr_group_id INTEGER);
        INSERT INTO quipu VALUES ('QU0001', '["KH0002","KH0003"]'), ('QU0002', '[]'), ('QU0003', '["KH0004"]');
    """)
    rows = [
        ("c2", "QU0001", 1, 2, None, None, "no_knots", "absent", 1, 7),
        ("c1", "QU0001", 1, 1, 40, "W", "available", "complete", 1, 7),
        ("c3", "QU0001", 1, 3, 5, "AB", "invalid_contribution", "partial", 1, None),
        ("s1", "QU0001", 1, 1, 9, "W", "available", "complete", 2, 7),
        ("d1", "QU0001", 2, 1, 80, "KB", "available", "complete", 1, 8),
    ]
    con.executemany("INSERT INTO cord VALUES (?,?,?,?,?,?,?,?,?,?)", rows)
    con.commit()
    con.close()


def test_load_keeps_nulls_levels_and_empty_records(tmp_path):
    db = tmp_path / "q.sqlite"
    build_db(db)
    records = {(r.quipu_id, r.record_index): r for r in load_records(db)}
    assert set(records) == {("QU0001", 1), ("QU0001", 2), ("QU0003", 1)}
    first = records[("QU0001", 1)]
    assert first.kh == "KH0002"
    assert [c.order for c in first.cords] == [1, 2, 3]  # level-2 cord excluded
    assert [c.value for c in first.cords] == [40, None, None]  # null stays null, never 0
    assert [c.color for c in first.cords] == ["W", None, None]  # partial color is null
    assert first.cords[2].group_id is None
    assert records[("QU0001", 2)].kh == "KH0003"
    assert records[("QU0003", 1)].cords == ()


def test_value_rule_only_trusts_available():
    assert cord_from_row(1, "W", "complete", 0, "available", 1).value == 0
    assert cord_from_row(1, "W", "complete", 7, "omitted_knots", 1).value is None


def test_catalog_strips_codes_and_scales_to_255(tmp_path):
    csv_path = tmp_path / "c.csv"
    csv_path.write_text("﻿ISCC_NBS_NUM,AS_COLOR_CD,COLOR_DESCR,R_DEC,G_DEC,B_DEC,COLOR,INTENSITY\n"
                        "56,DB ,deep brown,0.302,0.1333,0.0549,B,4\n", encoding="utf-8")
    assert load_catalog(csv_path) == {"DB": [77, 34, 14]}
