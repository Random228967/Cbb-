# Z5 (Dec 15): does an AGREE favorite-spread mispricing carry to the same book's moneyline?
import pandas as pd, numpy as np
d = pd.read_pickle('/tmp/model/hist_cands.pkl'); d = d[d.lg == 'basketball_ncaab']
a = d[(d.mk == 'spreads') & (d.ev >= .02) & (d.ev_cons >= .01) & (d.ev <= .25) & (d.line < 0) & (d.line >= -9.5)].sort_values('at')
a = a.groupby(['gid', 'side']).head(1)
ml = d[d.mk == 'h2h'][['gid', 'at', 'book', 'side', 'price', 'ev', 'ev_cons', 'res', 'pnl', 'clv']]
m = a.merge(ml, on=['gid', 'at', 'book', 'side'], how='left', suffixes=('', '_ml'))
m['ml_ev_ge1'] = m.ev_ml >= .01
for s, g in m.groupby('season'):
    print(f"\n{s}: AGREE fav spreads n={len(g)} | ML present with EV>=0: {g.ev_ml.notna().mean():.2f} | ML EV>=1%: {g.ml_ev_ge1.mean():.2f} | median ML EV (where >=0) {g.ev_ml.median():.3f}")
    print(f"  spread: win {(g.res==1).mean():.3f} ROI {g.pnl.mean():+.3f} CLV {g.clv.mean():+.4f} (n={len(g)})")
    h = g[g.ev_ml.notna()]
    print(f"  same games, ML (EV>=0 only, n={len(h)}): win {(h.res_ml==1).mean():.3f} ROI {h.pnl_ml.mean():+.3f} CLV {h.clv_ml.mean():+.4f} | spread on these: win {(h.res==1).mean():.3f} ROI {h.pnl.mean():+.3f} CLV {h.clv.mean():+.4f}")
    h2 = g[g.ml_ev_ge1]
    print(f"  ML EV>=1% (n={len(h2)}): ML win {(h2.res_ml==1).mean():.3f} ROI {h2.pnl_ml.mean():+.3f} CLV {h2.clv_ml.mean():+.4f} avg ML price {h2.price_ml.mean():.0f}")
