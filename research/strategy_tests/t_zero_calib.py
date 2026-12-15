# Dec 15 (Muse critique): out-of-sample calibration of three translation rules across zero, NCAAB.
# Reference = consensus CLOSING home spread S (median of SBR books; no-vig ~0.5 at S). Target lines L = S + d crossing zero.
# Predict home cover prob at L (push = half) with: slope (0.033/pt), trim (no credit inside (-0.5,0.5)), empirical pmf (fit on 2019-23).
import pandas as pd, numpy as np
D = pd.read_pickle('/tmp/zc.pkl').dropna(subset=['SC']); D = D[D.lg == 'NCAAB'].drop_duplicates(['ym', 'SC', 'M'])
D['season'] = D.ym.str[:4].astype(int) + (D.ym.str[5:7].astype(int) >= 8)
close = D[D.SC.abs() <= 3]
tr, te = close[close.season <= 2023], close[close.season >= 2024]
def cov(M, L): return np.where(M + L > 0, 1.0, np.where(M + L == 0, 0.5, 0.0))
# empirical pmf of margin residual relative to S? use pmf of M for games near S (fit on train, by S rounded)
def emp_gain(S, L):   # P(cover at L) - P(cover at S) from train games with the same S
    g = tr[tr.SC == S]
    if len(g) < 80: g = tr[(tr.SC - S).abs() <= 0.5]
    return cov(g.M.values, L).mean() - cov(g.M.values, S).mean()
def trim_len(a, b):
    lo, hi = min(a, b), max(a, b); return (hi - lo) - max(0.0, min(hi, 0.5) - max(lo, -0.5))
rows = []
for S, g in te.groupby('SC'):
    for d in [-2, -1.5, -1, -0.5, 0.5, 1, 1.5, 2]:
        L = S + d
        if not (min(S, L) < 0 < max(S, L) or 0 in (S, L)): continue   # only translations touching/crossing zero
        base = cov(g.M.values, S).mean()   # actual cover at S in test (should be ~0.5)
        act = cov(g.M.values, L).mean() - base
        rows.append(dict(S=S, L=L, n=len(g), actual=act, slope=0.033 * d, trim=0.033 * np.sign(d) * trim_len(S, L), emp=emp_gain(S, L)))
R = pd.DataFrame(rows)
w = R.n
for m in ['slope', 'trim', 'emp']:
    err = R[m] - R.actual
    print(f'{m:>5}: weighted mean error {np.average(err, weights=w):+.4f}  weighted MAE {np.average(err.abs(), weights=w):.4f}')
print(R.round(3).to_string())
