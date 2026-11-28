# predictiva_previa.py: option (e) of Amendment 3, a DESIGN TOOL, not evidence. Prior predictive of
# the number of passes among non-digitized khipus (781, ~1,100) and holdout pools, under H0 and H1,
# conditioned on composition (colors and fraction of multiples of 40) measured in the 605 corpus
# records, not on cord order. Usage: python predictiva_previa.py <quipus.sqlite>  (needs numpy).
import collections, json, os, sqlite3, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
DB = sys.argv[1]
con = sqlite3.connect(f"file:{DB}?mode=ro", uri=True)
recs = [r for r in con.execute("SELECT quipu_id, okr_ids FROM quipu")]
cords = collections.defaultdict(list)
for q, ri, col, cst, val, vst in con.execute(
        "SELECT quipu_id, record_index, color_pattern, color_status, total_value, value_status "
        "FROM cord WHERE okr_level = 1 ORDER BY quipu_id, record_index, recorded_order"):
    cords[(q, ri)].append((col if cst == "complete" else None, val if vst == "available" else None))
# records = (quipu_id, record_index) pairs; quipus without level-1 cords count as one empty record
keys = set(cords)
for q, ids in recs:
    if not any(k[0] == q for k in keys):
        keys.add((q, 1))
n_rec = len(keys)

def comp_class(cs):
    """c0: cannot pass G2 under any order (n < 6, < 2 colors or < 5 non-null multiples of 40);
    c2: >= 70 % of the non-null values are multiples of 40 (QU1001-like: 12/15);
    c1: everything else (some 6-cord stretch could reach 70 % under reordering)."""
    n = len(cs)
    vals = [v for _, v in cs if v is not None]
    m40 = sum(v % 40 == 0 for v in vals)
    ncol = len({c for c, _ in cs if c is not None})
    if n < 6 or ncol < 2 or m40 < 5:
        return "c0"
    if m40 / len(vals) >= 0.7:
        return "c2"
    return "c1"

cls = collections.Counter(comp_class(cords.get(k, [])) for k in keys)
out = {"records": n_rec, "composition_counts": dict(cls)}

# per-khipu pass probability under H0 by composition class (random order)
#  H0-comp-S1/S2: c2 passes like shuffled QU1001 (6.1 % / 10.2 %), c1 like the shuffled corpus
#  (8 passes in 455,000 evaluable record-replicates, the S2 figure, used for both), c0 never.
#  H0-plano-S1/S2: every evaluable khipu at 6.1 % / 10.2 % (the amendment's conservative H0).
P_C1 = 8 / 455000
H0S = {"H0_comp_S1": {"c0": 0, "c1": P_C1, "c2": 0.061}, "H0_comp_S2": {"c0": 0, "c1": P_C1, "c2": 0.102},
       "H0_plano_S1": None, "H0_plano_S2": None}
FLAT = {"H0_plano_S1": 0.061, "H0_plano_S2": 0.102}
EV = (455, 150)  # evaluable / not evaluable in the corpus
rng = np.random.default_rng(1549)
DRAWS = 200_000
alpha_dir = np.array([cls["c0"], cls["c1"], cls["c2"]], float) + 0.5

def simulate(M, h0, k_mnar=1.0, pi=0.0, s=1.0):
    """Draws of K = passes among M khipus. Composition shares ~ Dirichlet(corpus + 0.5), c2 odds tilted
    by k_mnar; evaluable share ~ Beta(455.5, 150.5); under H1 a share pi carries the signature and passes
    with prob s (signature khipus are evaluable and c2 by construction)."""
    q = rng.dirichlet(alpha_dir, DRAWS)
    if k_mnar != 1.0:
        odds = q[:, 2] / (1 - q[:, 2]) * k_mnar
        q2 = odds / (1 + odds)
        rest = (1 - q2) / (q[:, 0] + q[:, 1])
        q = np.column_stack([q[:, 0] * rest, q[:, 1] * rest, q2])
    e = rng.beta(EV[0] + 0.5, EV[1] + 0.5, DRAWS)
    if h0 in FLAT:
        p0 = e * FLAT[h0]
    else:
        pc = H0S[h0]
        p0 = e * (q[:, 0] * pc["c0"] + q[:, 1] * pc["c1"] + q[:, 2] * pc["c2"])
    p = pi * s + (1 - pi) * p0
    return rng.binomial(M, np.clip(p, 0, 1))

def summ(x):
    return {"E": float(x.mean()), "P0": float((x == 0).mean()), "q95": int(np.quantile(x, .95)),
            "q99": int(np.quantile(x, .99))}

def kstar(x, alpha=0.05):
    for k in range(0, int(x.max()) + 2):
        if (x >= k).mean() <= alpha:
            return k

res = {}
for M in (781, 1100, 105, 164):
    for h0 in H0S:
        for km in (1.0, 5.0, 20.0):
            if h0 in FLAT and km != 1.0:
                continue
            x0 = simulate(M, h0, km)
            k = kstar(x0)
            row = {"M": M, "H0": h0, "k_mnar": km, "H0_pred": summ(x0), "k_star_0.05": k}
            for pi in (0.05, 0.10, 0.20):
                for s in (1.0, 0.5):
                    x1 = simulate(M, h0, km, pi, s)
                    row[f"P(K>=k*|pi={pi},s={s})"] = float((x1 >= k).mean())
                    row[f"E_H1_pi{pi}_s{s}"] = float(x1.mean())
            res[f"M{M}_{h0}_k{km}"] = row
out["simulacion"] = res
out["semilla"] = 1549
out["draws"] = DRAWS
json.dump(out, open(os.path.join(HERE, "predictiva_previa_out.json"), "w", encoding="utf-8"), indent=1)
print("records", n_rec, "composition", dict(cls))
for key, r in res.items():
    h = r["H0_pred"]
    print(f"{key:<28} E0={h['E']:.3f} P0={h['P0']:.3f} q95={h['q95']} k*={r['k_star_0.05']} | "
          + " ".join(f"{pi}/{s}:{r[f'P(K>=k*|pi={pi},s={s})']:.2f}" for pi in (0.05, 0.10, 0.20) for s in (1.0, 0.5)))
