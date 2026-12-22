# Re-run of conf_specialist using only games between teams that are in the conference in 2026-27 (seen on file: departures removed).
import io,contextlib
with contextlib.redirect_stdout(io.StringIO()):
    from conf_specialist import *
GONE={'CUSA':['Louisiana Tech','UTEP'],'NEC':['Merrimack','Sacred Heart','Saint Francis'],'ASUN':['Austin Peay','Central Ark','Eastern Kent','North Alabama','West Georgia','Kennesaw'],'MEAC':[],'MAAC':[],'Patriot':[],'America East':[],'Big South':[],'CAA':['Delaware'],'SoCon':[],'A-10':['Massachusetts'],'Sun Belt':['Texas State']}
S=bets(2,'sp')[1];T=bets(3,'tot')[1]
R['h']=R.date.dt.tz_convert('America/New_York').dt.hour+R.date.dt.minute/60; R['h']=R.h.where(R.h>5,R.h+24)
f=lambda b:f"{(b.res>0).sum()}-{(b.res<0).sum()}"
for c,g in GONE.items():
    ok=lambda B:B[(B.cf==c)&~B.home.map(lambda n:any(n.startswith(x) for x in g))&~B.away.map(lambda n:any(n.startswith(x) for x in g))]
    s,t=ok(S),ok(T); b=pd.concat([s,t]); w=(b.res>0).sum(); n=len(b); x=ok(R); x=x[x.season==2026]
    print(f"{c:13} early {100*(x.h<=19.51).mean():.0f}% league games26 {len(x)} | {f(b)} {w/n:.3f} {w*.909-(n-w):+.1f}u | sp {f(s)} clv",[round(s[s.season==y].clv.mean(),2) for y in(2024,2025,2026)],f"| tot {f(t)} clv",[round(t[t.season==y].clv.mean(),2) for y in(2024,2025,2026)],'| yr',[f(b[b.season==y]) for y in(2024,2025,2026)])
