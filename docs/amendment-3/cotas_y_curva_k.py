# cotas_y_curva_k.py: options (a) and (b) of Amendment 3. Descriptive bounds for 0/605 (Jeffreys,
# rule of three, Clopper-Pearson), beta-binomial predictive for 781 and ~1,100 non-digitized khipus,
# and the MNAR curve "95 % bound vs odds ratio k" for k = 0.5..20, with the k needed for 1 % and 6.1 %.
# Needs scipy: run with `python cotas_y_curva_k.py` (no -I). Writes cotas_y_curva_k_out.json.
import json, os
import numpy as np
from scipy import stats, special, optimize

HERE = os.path.dirname(os.path.abspath(__file__))
n = 605
out = {"n": n, "x": 0}
out["tasa"] = {
    "regla_de_tres_pct": 3 / n * 100,
    "clopper_pearson_unilateral95_pct": (1 - 0.05 ** (1 / n)) * 100,
    "jeffreys_unilateral95_pct": stats.beta(0.5, n + 0.5).ppf(0.95) * 100,
    "jeffreys_media_pct": stats.beta(0.5, n + 0.5).mean() * 100,
    "uniforme_unilateral95_pct": stats.beta(1, n + 1).ppf(0.95) * 100,
}
pred = {}
for name, a, b in (("jeffreys", 0.5, 0.5), ("uniforme", 1, 1)):
    for m in (781, 1100):
        bb = stats.betabinom(m, a, b + n)
        pred[f"{name}_m{m}"] = {"E_K": bb.mean(), "P_K0": bb.pmf(0), "q95": int(bb.ppf(0.95)),
                                "q99": int(bb.ppf(0.99))}
out["predictiva"] = pred

# MNAR: odds of passing among non-digitized are k times the corpus odds (applied to each 95 % bound)
bases = {"jeffreys95": stats.beta(0.5, n + 0.5).ppf(0.95), "cp95": 1 - 0.05 ** (1 / n)}
ks = [0.5, 1, 1.5, 2, 3, 5, 7.5, 10, 15, 20]
curve = []
for k in ks:
    row = {"k": k}
    for lab, p in bases.items():
        pk = special.expit(special.logit(p) + np.log(k))
        row[f"{lab}_pct"] = pk * 100
        for m in (781, 1100):
            row[f"{lab}_E_pases_m{m}"] = pk * m
            # census-wide rate if the corpus is at 0 and the m non-digitized are at pk
            row[f"{lab}_tasa_censo_m{m}_pct"] = pk * m / (n + m) * 100
    curve.append(row)
out["curva_k"] = curve

def k_for(target, p):
    return optimize.brentq(lambda lk: special.expit(special.logit(p) + lk) - target, -5, 10)
out["k_necesario"] = {lab: {"1pct": float(np.exp(k_for(0.01, p))), "6.1pct": float(np.exp(k_for(0.061, p))),
                            "10.2pct": float(np.exp(k_for(0.102, p)))} for lab, p in bases.items()}
json.dump(out, open(os.path.join(HERE, "cotas_y_curva_k_out.json"), "w", encoding="utf-8"), indent=1)

print("Tasa con 0/605:", {k: round(v, 3) for k, v in out["tasa"].items()})
for k, v in pred.items():
    print(f"  {k}: E[K]={v['E_K']:.2f} P(K=0)={v['P_K0']:.3f} q95={v['q95']} q99={v['q99']}")
print("k | Jeffreys95 % | CP95 % | E pases 781 (J/CP) | E pases 1100 (J/CP)")
for r in curve:
    print(f"{r['k']:>4} | {r['jeffreys95_pct']:.2f} | {r['cp95_pct']:.2f} | "
          f"{r['jeffreys95_E_pases_m781']:.1f}/{r['cp95_E_pases_m781']:.1f} | "
          f"{r['jeffreys95_E_pases_m1100']:.1f}/{r['cp95_E_pases_m1100']:.1f}")
print("k necesario:", {a: {t: round(v, 2) for t, v in d.items()} for a, d in out["k_necesario"].items()})
