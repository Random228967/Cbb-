import sys; sys.path.insert(0,'/tmp/rt')
from load import *
oc=pd.read_csv('/tmp/od/research/espn_open_close.csv.gz')
oc=oc.rename(columns={'home_score':'hs','away_score':'as_'}); oc['margin']=oc.hs-oc.as_; oc['total']=oc.hs+oc.as_
data={'NCAAB':oc,'NBA':load('nba'),'NFL':load('nfl'),'CFB':load('cfb')}
print('[A] LINE SLOPES: share of games whose result lands within 1 point of the closing number (= win-probability value of 1 point), vs scanner constants')
CONST={'NCAAB':(0.033,0.026),'NBA':(0.030,0.022)}
for lg,d in data.items():
    r=(d.margin+d.close_spread).dropna(); t=(d.total-d.close_total).dropna()
    # value of moving the line 1 point: P(-1 < r <= 0) style mass averaged over a 4-pt window around 0
    sl=lambda x: ((x.abs()<=2).mean())/4
    print(f'  {lg}: spread slope {sl(r):.4f}/pt (n={len(r)}), total slope {sl(t):.4f}/pt (n={len(t)})', '| scanner uses', CONST.get(lg,'-'))
print('\n[A2] NFL KEY NUMBERS: how often the favorite wins by exactly N (closing spread 2.5-3.5 / all games)')
nfl=data['NFL'].dropna(subset=['close_spread']).copy(); nfl['fm']=np.where(nfl.close_spread<0,nfl.margin,-nfl.margin); nfl['L']=nfl.close_spread.abs()
for N in [3,7,10,6,4,14,1,2]:
    a=(nfl.fm==N).mean(); b=(nfl[(nfl.L>=2.5)&(nfl.L<=3.5)].fm==N).mean(); c=(nfl[(nfl.L>=6.5)&(nfl.L<=7.5)].fm==N).mean()
    print(f'  margin {N:2d}: all {100*a:.1f}% | lines 2.5-3.5: {100*b:.1f}% | lines 6.5-7.5: {100*c:.1f}%')
cfb=data['CFB'].dropna(subset=['close_spread']).copy(); cfb['fm']=np.where(cfb.close_spread<0,cfb.margin,-cfb.margin)
print('  CFB margin 3: %.1f%%, 7: %.1f%%'%(100*(cfb.fm==3).mean(),100*(cfb.fm==7).mean()))
print('  NCAAB: most common margin share %.1f%% (margin %d)'%(100*oc.margin.abs().value_counts(normalize=True).max(),oc.margin.abs().value_counts().idxmax()))
# value of buying half a point (spread on the key number): e.g. +2.5 -> +3 (dog) or -3 -> -2.5 (fav)
p3=(nfl[(nfl.L>=2.5)&(nfl.L<=3.5)].fm==3).mean(); p7=(nfl[(nfl.L>=6.5)&(nfl.L<=7.5)].fm==7).mean()
print(f'  buying the half-point on/off 3 is worth about {100*p3/2:.1f}% win prob (~{100*p3:.0f} cents of juice); on/off 7 about {100*p7/2:.1f}% (~{100*p7:.0f} cents)')
# ---- F. Wong teasers ----
print('\n[F] WONG TEASERS (6 pts, NFL closing lines)')
nfl['dog_m']=-nfl.fm
legs=[]
for _,x in nfl.iterrows():
    if 7.5<=x.L<=8.5: legs.append({'type':'fav -7.5/-8.5 -> -1.5/-2.5','win':float(x.fm>x.L-6) if x.fm!=x.L-6 else np.nan,'tot':x.close_total,'season':x.season})
    if 1.5<=x.L<=2.5: legs.append({'type':'dog +1.5/+2.5 -> +7.5/+8.5','win':float(x.dog_m>-(x.L+6)) if x.dog_m!=-(x.L+6) else np.nan,'tot':x.close_total,'season':x.season})
lg_=pd.DataFrame(legs)
for t,y in lg_.groupby('type'):
    print(f'  {t}: leg win {100*y.win.mean():.1f}% (n={y.win.notna().sum()}) | totals <=44: {100*y[y.tot<=44].win.mean():.1f}% (n={(y.tot<=44).sum()}) | totals >44: {100*y[y.tot>44].win.mean():.1f}%')
allw=lg_.win.mean(); low=lg_[lg_.tot<=44].win.mean()
for pr in [-110,-120,-130]:
    be=np.sqrt(abs(pr)/(abs(pr)+100)); dc=1+100/abs(pr)
    print(f'  at {pr}: break-even leg {100*be:.2f}% | 2-team ROI all legs {100*(allw**2*dc-1):+.1f}% | totals<=44 {100*(low**2*dc-1):+.1f}%')
print('  by season (all legs):',' '.join(f'{s}:{100*y.win.mean():.0f}%' for s,y in lg_.groupby('season')))
# ---- G. bridge too far: fade big line moves at the close ----
print('\n[G] FADE THE STEAM: bet against big open->close moves, at the closing line')
for lg,d,th in [('NCAAB',oc,3),('NCAAB',oc,2),('NBA',data['NBA'],2),('NFL',data['NFL'],1.5),('CFB',data['CFB'],3)]:
    x=d.dropna(subset=['open_spread','close_spread']).copy(); mv=x.close_spread-x.open_spread; x=x[mv.abs()>=th]; mv=mv[mv.abs()>=th]
    hc=np.where(x.margin+x.close_spread>0,1.0,np.where(x.margin+x.close_spread<0,0.0,np.nan))
    # move negative = home got more favored (money on home); fade = bet away
    fade=np.where(mv<0,1-hc,hc)
    print(f'  {lg} spread moves {th}+ pts: fading wins {rate(fade)}')
    xt=d.dropna(subset=['open_total','close_total']).copy(); mt=xt.close_total-xt.open_total; xt=xt[mt.abs()>=th*1.5]; mt=mt[mt.abs()>=th*1.5]
    un=np.where(xt.total<xt.close_total,1.0,np.where(xt.total>xt.close_total,0.0,np.nan)); fade_t=np.where(mt>0,un,1-un)
    print(f'  {lg} total moves {th*1.5}+ pts: fading wins {rate(fade_t)}')
