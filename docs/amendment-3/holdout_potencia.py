# holdout_potencia.py: option (c) of Amendment 3. Exact one-sided binomial test for the preregistered
# holdout: threshold k(N) such that P(K >= k | H0) <= alpha, and power under H1 p1 = pi*s + (1-pi)*p0,
# for H0 = 6.1 % (primary), 0.494 % (corpus) and 10.2 % (S2). Same arithmetic as power3.py (PR #7).
# Pure python: python -I holdout_potencia.py. Writes holdout_potencia_out.json.
import json, os
from math import lgamma, log, exp

HERE = os.path.dirname(os.path.abspath(__file__))

def pmfs(n, p):
    if p <= 0:
        return [1.0] + [0.0] * n
    if p >= 1:
        return [0.0] * n + [1.0]
    return [exp(lgamma(n + 1) - lgamma(k + 1) - lgamma(n - k + 1) + k * log(p) + (n - k) * log(1 - p))
            for k in range(n + 1)]

def sfs(n, p):
    a = pmfs(n, p); s = [0.0] * (n + 2)
    for k in range(n, -1, -1):
        s[k] = s[k + 1] + a[k]
    return s

def threshold(N, p0, alpha):
    s0 = sfs(N, p0)
    return next(k for k in range(N + 2) if s0[k] <= alpha)

def power(N, p0, p1, alpha):
    k = threshold(N, p0, alpha)
    return k, (sfs(N, p1)[k] if k <= N else 0.0), sfs(N, p0)[k] if k <= N else 0.0

H0 = {"S1_6.1": 0.061, "corpus_CP95_0.494": 0.00494, "S2_10.2": 0.102}
ALPHA = 0.05
PIS = (0.05, 0.10, 0.20, 0.30)
SS = (1.0, 0.5)
EVAL = 455 / 605  # evaluable fraction in the corpus

out = {"alpha": ALPHA, "H0": H0, "evaluable_fraction": EVAL}
# frozen threshold table: k(N_eval) for every N_eval 1..300 under each H0
out["umbral_k_por_N_eval"] = {lab: {N: threshold(N, p0, ALPHA) for N in range(1, 301)} for lab, p0 in H0.items()}

pools = {"nivel1_ejemplo_20": 20, "nivel1_ejemplo_50": 50, "nivel3_105_publicos": 105,
         "nivel3a_72_fuera_khipu_db": 72, "nivel2_164_no_publicos": 164, "nivel1_ejemplo_100": 100}
tab = []
for pool, Nraw in pools.items():
    Ne = round(Nraw * EVAL)
    for lab, p0 in H0.items():
        k = threshold(Ne, p0, ALPHA)
        row = {"pool": pool, "N_bruto": Nraw, "N_eval": Ne, "H0": lab, "k": k,
               "alpha_real": sfs(Ne, p0)[k] if k <= Ne else 0.0}
        for pi in PIS:
            for s in SS:
                row[f"pot_pi{pi}_s{s}"] = power(Ne, p0, pi * s + (1 - pi) * p0, ALPHA)[1]
        tab.append(row)
out["potencia"] = tab

# N_eval needed for 80 % power
def n_for(p0, p1, target=0.8, nmax=3000):
    for N in range(5, nmax + 1):
        k, pw, _ = power(N, p0, p1, ALPHA)
        if pw >= target:
            return N, k
    return None
out["N_eval_80pct"] = {lab: {f"pi{pi}_s{s}": n_for(p0, pi * s + (1 - pi) * p0) for pi in PIS for s in SS}
                       for lab, p0 in H0.items()}
json.dump(out, open(os.path.join(HERE, "holdout_potencia_out.json"), "w", encoding="utf-8"), indent=1)

for r in tab:
    print(f"{r['pool']:<26} Nb={r['N_bruto']:>3} Ne={r['N_eval']:>3} {r['H0']:<18} k>={r['k']:<3} "
          f"a={r['alpha_real']:.3f} | " + " ".join(f"{pi}/{s}:{r[f'pot_pi{pi}_s{s}']:.2f}" for pi in PIS for s in SS))
for lab, d in out["N_eval_80pct"].items():
    print(lab, d)
