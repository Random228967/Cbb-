# S6: score the minute-by-minute episodes (auto/prop_gap_life.mjs). First episode per player/stat/side; bet d minutes after it appears IF the same line and price (within 3 cents) is still up.
import json,glob,sys,collections,random,os
sys.argv,av=[sys.argv[0],'/tmp/sp/papi_props','1999-01-01','1999-01-02'],sys.argv[1:]
import season_bt as S
A,Z=av[0],av[1]; names=S.names; random.seed(4); E=[]; ng=0
for f in sorted(glob.glob(f'{S.D}/gaps/*.json')):
    d=os.path.basename(f)[:10]
    if not A<=d<=Z or not os.path.exists(f'{S.D}/box/{d}.json'): continue
    ng+=1; g=json.load(open(f)); bx={S.cn(b[2]):b for b in json.load(open(f'{S.D}/box/{d}.json'))}
    for e in g['eps']:
        pid,s=e['ps'].split('|'); q=bx.get(S.fl(names.get(pid,'?')))
        if not q or not q[7]: continue
        x=q[3+S.IX[s]]; w=0 if x==e['L'] else (e['pr']-1 if (x>e['L'])==(e['s']==0) else -1); E.append(dict(e,g=g['id'],d=d,p=pid,st=s,w=w))
def ci(B): return S.ci([(b['g'],b['w']) for b in B])
def show(n,B):
    if len(B)<8: print(f'{n:50s} n={len(B)}'); return
    a,z=ci(B); W=sum(b['w']>0 for b in B); print(f"{n:50s} n={len(B):5d} {100*W/max(1,sum(b['w']!=0 for b in B)):.1f}% ROI {100*sum(b['w'] for b in B)/len(B):+.1f}% [{100*a:+.1f},{100*z:+.1f}] claim {100*sum(b['ev'] for b in B)/len(B):+.1f}% per game {len(B)/ng:.1f}")
def first(F):
    o={}
    for e in sorted(E,key=lambda e:e['t']):
        if F(e) and e['t']<=570: o.setdefault((e['g'],e['p'],e['st'],e['s']),e)
    return list(o.values())
if __name__=='__main__':
    print(ng,'games',len(E),'episodes; minutes the price lasted: median',S.med([e['life'] for e in E]),collections.Counter('<1' if e['life']<1 else '1' if e['life']<2 else '2-3' if e['life']<4 else '4-10' if e['life']<=10 else '11-30' if e['life']<=30 else '30+' for e in E))
    for d in(0,1,3,5,10,30): show(f'5%+, still there after {d} min',first(lambda e:e['life']>d))
    show('gone within 1 min (phantom / unbettable)',[e for e in first(lambda e:e['life']<=1)])
    for b in S.MINE: show(f'  {b}, alive after 3 min',first(lambda e:e['life']>3 and e['b']==b))
    show('  alive 3 min AND edge still 5%+ then',first(lambda e:e['life']>3 and (e['ev3'] or 0)>=.05))
    show('  alive 3 min, claim 8%+',first(lambda e:e['life']>3 and e['ev']>=.08)); show('  alive 3 min, claim 5-8%',first(lambda e:e['life']>3 and e['ev']<.08))
    show('  alive 3 min, our price changed <10 min ago',first(lambda e:e['life']>3 and e['stale']<10)); show('  alive 3 min, our price unchanged 60+ min',first(lambda e:e['life']>3 and e['stale']>=60))
