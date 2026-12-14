# Y4 (Dec 14 2026, pre-registered): do AGREE prices last 3 h, and does lasting predict lower CLV?
import pandas as pd, numpy as np
df = pd.read_pickle('/tmp/model/hist_cands.pkl'); df = df[(df.lg == 'basketball_ncaab') & (df.ldiff <= 1.0)].copy()
df['line'] = df['line'].fillna(-999)
df['agree'] = (df.ev >= 0.02) & (df.ev_cons >= 0.01)
key = ['gid', 'mk', 'book', 'side', 'line']
snaps = df.groupby('gid')['at'].apply(lambda s: sorted(set(s))).to_dict()
ag = {tuple(r) for r in df[df.agree][key + ['at']].itertuples(index=False, name=None)}
def nxt(g, a):
    s = snaps[g]; i = s.index(a); return s[i + 1] if i + 1 < len(s) else None
e = df[df.agree].copy(); e['nxt'] = [nxt(g, a) for g, a in zip(e.gid, e['at'])]; e = e[e.nxt.notna()]
e['persist'] = [(g, m, b, s, l, n) in ag for g, m, b, s, l, n in zip(e.gid, e.mk, e.book, e.side, e.line, e.nxt)]
e = e.sort_values('at').drop_duplicates(['gid', 'mk', 'book', 'side'])   # first sighting per bet
for (season, per), g in e.groupby(['season', 'persist']):
    print(season, 'persisted' if per else 'gone', 'n', len(g), 'CLV %+.1f%%' % (g.clv.mean() * 100), 'pos %.0f%%' % ((g.clv > 0).mean() * 100),
          'ROI %+.1f%%' % (g.pnl.mean() * 100), 'win %.0f%%' % ((g.res == 1).mean() * 100))
print('persist share by season:', e.groupby('season').persist.mean().round(3).to_dict())
print('by book:', e.groupby('book').persist.agg(['mean', 'size']).round(2).to_dict())
