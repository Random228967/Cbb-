# Dec 15 protect check: does the uniform-slope line translation (0.033/pt NCAAB, 0.030 NBA) overstate edges when it crosses 0?
# College/NBA games cannot end tied, so moving a spread from -1.5 to +0.5 gains only margin == +1 (one integer), not two points of slope.
import glob, gzip, json, numpy as np, pandas as pd, sys
rows = []
for f in glob.glob('/tmp/od/sbr/*.gz') + glob.glob('/tmp/od/sbr2/ncaa-basketball/*.gz') + glob.glob('/tmp/od/sbr2/nba-basketball/*.gz'):
    lg = 'NBA' if 'nba' in f else 'NCAAB'
    for l in gzip.open(f, 'rt'):
        g = json.loads(l)
        if g.get('status') != 'Final' or g.get('hs') is None: continue
        v = [B.get('sc', {}).get('hs') for B in (g.get('books') or {}).values() if B.get('sc')]
        v = [x for x in v if x is not None]
        if len(v) < 2: continue
        rows.append((lg, float(np.median(v)), g['hs'] - g['as']))
D = pd.DataFrame(rows, columns=['lg', 'S', 'M']).drop_duplicates()
for lg in ['NCAAB', 'NBA']:
    d = D[D.lg == lg]
    print(f'\n{lg}: {len(d)} games; P(margin==0) = {(d.M == 0).mean():.4f}')
    for lo, hi in [(-3, -0.5), (-0.5, 0.5), (0.5, 3)]:
        x = d[(d.S >= lo) & (d.S <= hi)]
        print(f'  closing home spread in [{lo},{hi}] n={len(x)}: P(home margin = +1) {(x.M == 1).mean():.3f}, = -1 {(x.M == -1).mean():.3f}, = +2 {(x.M == 2).mean():.3f}, = +3 {(x.M == 3).mean():.3f}')
    # true cover prob change for common cross-zero translations, games with |S| <= 2.5
    x = d[d.S.abs() <= 2.5]
    def cover(L): return ((x.M + L) > 0).mean() + 0.5 * ((x.M + L) == 0).mean()   # home cover prob at home line L (push = half)
    for a, b in [(-1.5, 0.5), (-1, 1), (-0.5, 1.5), (-1.5, -0.5), (0.5, 2.5), (-2.5, -0.5), (-3.5, -1.5)]:
        print(f'  home line {a:+} -> {b:+}: empirical gain {cover(b) - cover(a):.3f} vs slope model {(0.033 if lg == "NCAAB" else 0.030) * (b - a):.3f}')
print()
for lg in ['NCAAB', 'NBA']:
    d = D[D.lg == lg]; r = d.M + d.S
    print(lg, 'resid SD', round(r.std(), 2), 'mean', round(r.mean(), 2), '| P(|M|<=10)', round((d.M.abs() <= 10).mean(), 3), '| P(M=1) all', round((d.M == 1).mean(), 4),
          '| P(resid in [-0.5,0.5])', round((r.abs() <= 0.5).mean(), 4), '| corr S,M', round(np.corrcoef(d.S, d.M)[0, 1], 3))
    x = d[d.S.abs() <= 2.5]; print('  close games n', len(x), 'P(|M|<=5)', round((x.M.abs() <= 5).mean(), 3), 'per-integer', round((x.M.abs() <= 5).mean() / 10, 4), 'M std', round(x.M.std(), 2))
