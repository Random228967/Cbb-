import re,base64,gzip,json,itertools
t=open('/tmp/bpx/t.txt').read(); P=dict(re.findall(r'ZZ(\d{4})([A-Za-z0-9+/=]+)',t)); D=json.loads(gzip.decompress(base64.b64decode(''.join(P[k] for k in sorted(P))))); json.dump(D,open('/tmp/boost.json','w'))
imp=lambda o:-o/(-o+100) if o<0 else 100/(o+100); dec=lambda o:1+o/100 if o>0 else 1+100/-o
from statistics import median
def pw(a,b):
    lo,hi=.3,5
    for _ in range(60):
        k=(lo+hi)/2
        if a**k+b**k>1: lo=k
        else: hi=k
    return a**k
L=[]
for g in D:
    for k,v in g['m'].items():
        mk,who,tm,pt,side=k.split('|')
        if 'draftkings' not in v: continue
        if mk=='h2h': o='|'.join([mk,who,tm,pt,g['a'] if side==g['h'] else g['h']])
        elif mk=='spreads': o='|'.join([mk,who,g['a'] if tm==g['h'] else g['h'],(lambda x:str(int(x)) if x==int(x) else str(x))(-float(pt)),side])
        else: o='|'.join([mk,who,tm,pt,'Under' if side=='Over' else 'Over'])
        w=g['m'].get(o,{}); f={b:pw(imp(v[b][0]),imp(w[b][0])) for b in v if b in w and b!='draftkings'}
        if len(f)<2 and 'pinnacle' not in f: continue
        fair=median(f.values()); d=v['draftkings'][0]; pin=f.get('pinnacle')
        low=min(fair,pin) if pin else fair
        L.append(dict(g=g['g'],t=g['t'],leg=f'{who} {tm}{side} {pt}'.strip()+' '+mk,mk=mk,who=who,dk=d,p=fair,pin=pin,n=len(f),ev=low*dec(d)-1,low=low,link=v['draftkings'][1]))
if __name__=='__main__':
    print(len(L)); 
    for lo,hi in((.72,.9),(.6,.72),(.5,.6)):
        print('---',lo,hi)
        for x in sorted([x for x in L if lo<=x['low']<hi],key=lambda x:-x['ev'])[:16]: print(f"{x['ev']*100:+5.1f}% p {x['low']:.3f} pin {x['pin'] and round(x['pin'],3)} n{x['n']} DK {x['dk']:+} | {x['leg']} | {x['g']} {x['t'][11:16]}")
    import math
    F=lambda s,g:[x for x in L if s in x['leg'] and g in x['g']]
    print('=== combos: 2 legs from one game + 1 from another')
    gs=sorted({x['g'] for x in L}); R=[]
    C=[x for x in L if x['ev']>-.012 and x['low']>=.58 and x['n']>=4]
    for g in gs:
        A=[x for x in C if x['g']==g]; O=[x for x in C if x['g']!=g]
        for a,b in itertools.combinations(A,2):
            if a['mk']==b['mk']=='totals' or (a['who'] and a['who']==b['who']): continue
            for c in O:
                d=dec(a['dk'])*dec(b['dk'])*dec(c['dk']); p=a['low']*b['low']*c['low']
                if 2.08<=d<=3.2: R.append((p*(1+1.5*(d-1))-1,p,d,[(x['leg'],x['dk'],x['g'][:18],round(x['low'],3)) for x in(a,b,c)]))
    for lo in(.44,.38,.3):
        print('win chance >=',lo)
        for r in sorted([r for r in R if r[1]>=lo],key=lambda r:-r[0])[:5]: print(f"EV {100*r[0]:+.0f}% win {100*r[1]:.0f}% odds {100*(r[2]-1):+.0f} boosted {150*(r[2]-1):+.0f}",r[3])
    for s,g in(('Alex SarrUnder 1.5 player_threes','Toronto'),('Under 1.5 player_threes','Toronto'),('Under 238.5','Toronto'),('Under 231.5','Detroit')):
        for x in F(s,g)[:3]: print(x['leg'],x['dk'],x['n'],x['low'],x['link'])
    for g in D:
        for k,v in g['m'].items():
            if (k.startswith('player_threes|Alex Sarr|') or k in('totals|||238.5|Under','totals|||238.5|Over') or k in('totals|||231.5|Under','totals|||231.5|Over')) : print(g['g'][:20],k,{b:o[0] for b,o in v.items()})
