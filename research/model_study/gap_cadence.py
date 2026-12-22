# how many S8-type bets would a scan every X minutes catch, and how do those do? (scan finds edge>=8% now; bet 3 min later if still up)
import sys; sys.path.insert(0,'/home/claude/cbb-/research/model_study'); sys.argv=['x','2026-10-20','2026-12-20']
import gap_life_score as G
E8=[e for e in G.E if e['ev']>=.08]
for step in(1,5,15,30,60,120):
    o={}
    for e in sorted(E8,key=lambda e:e['t']):
        s=-(-e['t']//step)*step   # first scan at/after it appears
        if s-e['t']+3<e['life'] and s<=570: o.setdefault((e['g'],e['p'],e['st'],e['s']),e)
    G.show(f'scan every {step} min, 8%+, still up 3 min after scan',list(o.values()))
for a,z in((0,240),(240,420),(420,510),(510,571)): G.show(f'appears {(600-z)/60:.1f}-{(600-a)/60:.1f} h before tip',[e for e in G.first(lambda e:e['life']>3 and e['ev']>=.08 and (e['ev3'] or 0)>=.05) if a<=e['t']<z])
