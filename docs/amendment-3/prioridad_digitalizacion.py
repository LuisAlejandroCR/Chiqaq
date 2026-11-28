# prioridad_digitalizacion.py: option (d) of Amendment 3. (1) Strata by collection with expected
# information gain per new khipu (Beta(0.5, n_h + 0.5) after 0/n_h) and registered selection
# probabilities for a batch; (2) a seeded, stratified validation sample of corpus records with photos
# to measure G1 read from photos against the recorded colors. Reads Chiqaq's rule.py/load.py read-only.
# Usage: python prioridad_digitalizacion.py <auditoria_seleccion_out.json> <quipus.sqlite> <pipeline dir>
import sys
sys.dont_write_bytecode = True
import collections, hashlib, json, math, os, random, sqlite3
import numpy as np
from scipy import stats

AUD, DB, PIPE = sys.argv[1:4]
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, PIPE)
import rule, load  # noqa: E402  (Chiqaq pipeline, imported read-only)

def h2(p):
    return -(p * np.log2(p) + (1 - p) * np.log2(1 - p))

def eig(n_h, draws=400_000, seed=1):
    d = stats.beta(0.5, n_h + 0.5)
    xs = d.rvs(size=draws, random_state=seed)
    xs = xs[(xs > 0) & (xs < 1)]
    return float(h2(d.mean()) - h2(xs).mean())

aud = json.load(open(AUD, encoding="utf-8"))
# corpus coverage per OKR collection (all collections, not only the top 25)
rows = aud["por_coleccion_top25"]
top = {r["coleccion"]: r["en_corpus"] for r in rows}
strata = []
for name, n_corpus in sorted(top.items(), key=lambda kv: (kv[1], kv[0])):
    strata.append({"estrato": name, "n_corpus": n_corpus})
for name, cnt in aud["colecciones_sin_corpus"]:
    if name in top:
        continue
    strata.append({"estrato": name, "n_corpus": 0, "kh_publicos": cnt})
strata.append({"estrato": "Colección del censo sin ningún KH (lista pendiente del apéndice)", "n_corpus": 0})
# partial pooling: a stratum's rate prior borrows N0 pseudo-records from the pooled 0/605
# (N0 = 10 is the "barely seen stratum" of PR #7; N0 = 0 is reported as sensitivity)
N0 = 10
cache = {}
for s in strata:
    n = s["n_corpus"]
    if n not in cache:
        cache[n] = (eig(n + N0), eig(n))
    s["eig_bits"], s["eig_bits_sin_pooling"] = cache[n]
base = eig(605)
for s in strata:
    s["eig_relativo_al_global"] = s["eig_bits"] / base

# selection probability per candidate khipu i in stratum h for a batch of B (Poisson sampling):
# pi_hi = min(1, B * w_h / sum_j N_j * w_j), N_j = candidates in stratum j (needs the census appendix).
# Example with N_j = public KH outside the corpus (the only stratum sizes known today).
B = 50
size = {n: c for n, c in aud["holdout_nivel3_por_coleccion"]}
for s in strata:
    s["N_candidatos_ejemplo"] = size.get(s["estrato"], 0)
den = sum(s["N_candidatos_ejemplo"] * s["eig_bits"] for s in strata)
for s in strata:
    s["prob_seleccion_ejemplo_lote50"] = min(1.0, B * s["eig_bits"] / den) if s["N_candidatos_ejemplo"] else None

# G1-from-photo validation sample: corpus records with image_url and G1 decidable from colors
con = sqlite3.connect(f"file:{DB}?mode=ro", uri=True)
img = {q: u for q, u in con.execute("SELECT quipu_id, image_url FROM quipu")}
mus = {q: m for q, m in con.execute("SELECT quipu_id, museum FROM quipu")}
recs = load.load_records(DB)
pos, neg, undec, noimg = [], [], 0, 0
for r in recs:
    colors = [c.color for c in r.cords]
    if len(colors) < rule.MIN_CORDS:
        continue
    if not img.get(r.quipu_id):
        noimg += 1
        continue
    if any(c is None for c in colors):
        undec += 1
        continue
    s2g = rule.runs(colors)
    g1 = bool(rule.alternating_windows([colors[a] for a, _ in s2g]))
    (pos if g1 else neg).append(f"{r.quipu_id}-{r.kh}-{r.record_index}")
rng = random.Random(1549)
sample_pos = sorted(rng.sample(sorted(pos), min(40, len(pos))))
sample_neg = sorted(rng.sample(sorted(neg), 60))

def wilson_half(p, n, z=1.96):
    den = 1 + z * z / n
    return z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / den

val = {"registros_con_foto_y_G1_decidible": len(pos) + len(neg), "G1_pasa": len(pos), "G1_falla": len(neg),
       "sin_foto": noimg, "color_incompleto": undec, "semilla": 1549,
       "muestra_pos": sample_pos, "muestra_neg": sample_neg,
       "sha256_muestra": hashlib.sha256("\n".join(sample_pos + sample_neg).encode()).hexdigest(),
       "semiancho_wilson_sens_0.9_n40": wilson_half(0.9, len(sample_pos)),
       "semiancho_wilson_esp_0.9_n60": wilson_half(0.9, 60),
       "semiancho_wilson_acuerdo_0.85_n100": wilson_half(0.85, 100)}
out = {"N0_pooling": N0, "eig_global_bits": base, "estratos": strata, "lote_B": B, "validacion_G1_fotos": val}
json.dump(out, open(os.path.join(HERE, "prioridad_digitalizacion_out.json"), "w", encoding="utf-8"),
          indent=1, ensure_ascii=False)
print(f"EIG global (n=605): {base:.5f} bits")
for s in sorted(strata, key=lambda s: (-s["eig_bits"], s["estrato"]))[:8] + sorted(strata, key=lambda s: (s["eig_bits"], s["estrato"]))[:3]:
    p = s["prob_seleccion_ejemplo_lote50"]
    print(f"{s['estrato'][:60]:<60} n={s['n_corpus']:>3} EIG={s['eig_bits']:.4f} x{s['eig_relativo_al_global']:.0f} "
          f"sinpool={s['eig_bits_sin_pooling']:.3f} Ncand={s['N_candidatos_ejemplo']} pi50={'-' if p is None else round(p, 3)}")
print({k: v for k, v in val.items() if not k.startswith("muestra")})
