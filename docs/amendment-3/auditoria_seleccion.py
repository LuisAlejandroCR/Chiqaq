# auditoria_seleccion.py: option (b) of Amendment 3. Compares the 605-record Chiqaq corpus with the
# OKR KH list (okr-kh-numbers.csv) and khipu.db by collection, country and region, and freezes the
# holdout lists (KH outside the corpus, KH outside khipu.db) with a sha256 of each sorted ID list.
# Usage: python -I auditoria_seleccion.py <okr-kh-numbers.csv> <khipu.db> <quipus.sqlite>
import csv, collections, hashlib, json, os, sqlite3, sys

CSV, KDB, QDB = sys.argv[1:4]
HERE = os.path.dirname(os.path.abspath(__file__))

def sha(p):
    return hashlib.sha256(open(p, "rb").read()).hexdigest()

def ro(p):
    return sqlite3.connect(f"file:{p}?mode=ro", uri=True)

rows = list(csv.DictReader(open(CSV, encoding="utf-8-sig", newline="")))
okr = {r["OKR Number"].strip(): r for r in rows}
kdb = ro(KDB)
db_kh = {}
for kh, region, prov, museum in kdb.execute("SELECT OKR_NUM, REGION, PROVENANCE, MUSEUM_NAME FROM khipu_main"):
    if kh:
        db_kh[kh.strip()] = {"region": (region or "").strip() or "(sin región)",
                             "prov": (prov or "").strip() or "(sin procedencia)"}
q = ro(QDB)
corpus_kh = collections.Counter()
for (ids,) in q.execute("SELECT okr_ids FROM quipu"):
    for k in json.loads(ids):
        corpus_kh[k] += 1
n_records = q.execute("SELECT COUNT(*) FROM (SELECT DISTINCT quipu_id, record_index FROM cord)").fetchone()[0]

C = set(corpus_kh)
ALL = set(okr)
DB = set(db_kh)

def norm_country(c):
    c = (c or "").strip()
    return c or "(vacío)"

EUROPE = {"Germany", "Sweden", "France", "Switzerland", "UK", "United Kingdom", "Scotland", "Italy", "Spain",
          "Austria", "Belgium", "Netherlands", "Denmark", "Czech Republic", "Finland", "Norway", "Hungary",
          "Poland", "Portugal", "Russia", "Ireland", "England"}

def continent(country):
    if country in EUROPE:
        return "Europa"
    if country in {"USA", "Canada"}:
        return "Norteamérica"
    if country in {"Peru", "Chile", "Bolivia", "Argentina", "Ecuador", "Brazil", "Colombia"}:
        return "Sudamérica"
    return "Otro/(vacío)"

def mc(counter, top=None):
    """most_common with ties broken by key, so output does not depend on hash randomization."""
    return sorted(counter.items(), key=lambda kv: (-kv[1], kv[0]))[:top]

def table(keyfun, universe, name, top=None):
    tot = collections.Counter(keyfun(k) for k in universe)
    inc = collections.Counter(keyfun(k) for k in universe if k in C)
    n_tot, n_inc = len(universe), sum(1 for k in universe if k in C)
    out = []
    for key, t in mc(tot, top):
        i = inc.get(key, 0)
        out.append({name: key, "universo": t, "en_corpus": i, "fuera": t - i,
                    "pct_universo": round(100 * t / n_tot, 1), "pct_corpus": round(100 * i / n_inc, 1),
                    "cobertura_pct": round(100 * i / t, 1)})
    # total variation distance between the corpus share and the universe share
    tvd = 0.5 * sum(abs(tot[k] / n_tot - inc.get(k, 0) / n_inc) for k in tot)
    return out, round(tvd, 3)

res = {"inputs": {"okr_csv_sha256": sha(CSV), "khipu_db_sha256": sha(KDB), "quipus_sqlite_sha256": sha(QDB)},
       "counts": {"okr_kh": len(ALL), "khipu_db_kh": len(DB), "corpus_kh_distinct": len(C),
                  "corpus_records_with_cords": n_records, "corpus_kh_not_in_okr_csv": sorted(C - ALL),
                  "kh_issue_dates": dict(mc(collections.Counter(r["KH Issue Date"].strip() for r in rows))),
                  "kh_max": max(ALL)}}

cty = lambda k: norm_country(okr[k]["Country"])
res["por_pais"], res["tvd_pais"] = table(cty, ALL, "pais")
res["por_continente"], res["tvd_continente"] = table(lambda k: continent(cty(k)), ALL, "continente")
col = lambda k: (okr[k]["Collection / Location"] or "").strip() or "(vacío)"
res["por_coleccion_top25"], res["tvd_coleccion"] = table(col, ALL, "coleccion", top=25)
res["n_colecciones_okr"] = len({col(k) for k in ALL})
res["n_colecciones_en_corpus"] = len({col(k) for k in ALL if k in C})
res["colecciones_sin_corpus"] = sorted(collections.Counter(col(k) for k in ALL if col(k) not in
                                       {col(j) for j in C if j in okr}).items(), key=lambda kv: (-kv[1], kv[0]))
reg = lambda k: db_kh[k]["region"]
res["por_region_khipu_db_top20"], res["tvd_region"] = table(reg, DB, "region", top=20)

# frozen holdout lists
def frozen(ids):
    ids = sorted(ids)
    return {"n": len(ids), "sha256_of_sorted_ids": hashlib.sha256("\n".join(ids).encode()).hexdigest(),
            "ids": ids}
out_db = ALL - DB
res["kh_fuera_de_khipu_db"] = frozen(out_db)
res["kh_fuera_de_khipu_db_pero_en_corpus"] = frozen(out_db & C)
# tier-3 holdout = public KH never scored by Chiqaq (outside the 605), split by khipu.db membership
res["holdout_nivel3_kh_publicos_fuera_del_corpus"] = frozen(ALL - C)
res["holdout_nivel3_a_fuera_de_khipu_db_y_del_corpus"] = frozen(out_db - C)
res["holdout_nivel3_por_coleccion"] = mc(collections.Counter(col(k) for k in ALL - C))
res["holdout_nivel3_por_fecha_kh"] = dict(mc(collections.Counter(okr[k]["KH Issue Date"].strip() for k in ALL - C)))
res["kh_en_khipu_db_fuera_del_corpus"] = frozen(DB - C)

json.dump(res, open(os.path.join(HERE, "auditoria_seleccion_out.json"), "w", encoding="utf-8"),
          indent=1, ensure_ascii=False)
skip = {"ids"}
def short(o):
    if isinstance(o, dict):
        return {k: short(v) for k, v in o.items() if k not in skip}
    return o
print(json.dumps(short(res), indent=1, ensure_ascii=False))
