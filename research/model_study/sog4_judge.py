# SOG2 kill-check (Jan 1 2027): DraftKings shots bets judged by Fanatics' last no-vig price, intervals by day. Usage: sog4_judge.py <folder with feat.csv.gz>
import sys; src=open('research/model_study/sog2_times.py').read().split("if __name__=='__main__':")[0]
a="        c=board(b,pid,st-60); tc=None\n"; assert a in src; src=src.replace(a,"        if b!='draftkings': continue\n        c=board('fanatics',pid,st-60); tc=None\n").replace("e[0]>=.02 and","e[0]>=ED and").replace("    g=collections.defaultdict(list);[g[v[0]]","    g=collections.defaultdict(list);[g[v[4]]")
for ed in(.02,.04):
    g={'ED':ed}; exec(compile(src,'x','exec'),g)
    for h in('first',7):
        V=g['B']['draftkings',h]; print(f'edge {ed:.0%}+ at',h,'result by day',g['ci'](V,2),'| value vs Fanatics last',g['ci'](V,3),'| from Dec 15',g['ci']([v for v in V if v[4]>='2026-12-15'],3))
