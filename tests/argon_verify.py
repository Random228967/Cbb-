# Independent re-calculation (written separately from the scanner, scipy-free): sharp, each projection, blend, edge, stake limit.
import json,sys,math
Phi=lambda z:.5*(1+math.erf(z/2**.5)); imp=lambda o:-o/(100-o) if o<0 else 100/(100+o)
def power(a,b):
    p,q=imp(a),imp(b)
    if p+q<=1.00001:return p/(p+q)
    lo,hi=1,16
    for _ in range(80):
        m=(lo+hi)/2
        if p**m+q**m>1:lo=m
        else:hi=m
    return p**lo
def zero(a,b): # spread move with the no-tie band removed
    n=0;st=.001;lo,hi=sorted((a,b));w=hi-lo-max(0,min(hi,.5)-max(lo,-.5));return w if b>a else -w
D=json.load(open(sys.argv[1]));bad=0;mx=0
for x in D:
    mk,A=x['mk'],x['side'] in('home','over'); L=None if mk=='m' else x['dk'][mk][0]
    if x['sharp_src'].startswith('Pinnacle'):
        e=x['pin'][mk]
        s=power(*e) if mk=='m' else power(e[1],e[2])+(.033*zero(e[0],L) if mk=='s' else -.026*(L-e[0]))
        if 'Kalshi' in x['sharp_src']: s=(s+x['kal'])/2
        s=s if A else 1-s
    else: s=x['p_sharp']
    S={}; d,b,m=x['dim'],x['bpi'],x['mac']
    if d:
        if mk=='m' and d.get('m') is not None:S['Dimers']=d['m']
        elif mk!='m' and d.get(mk) and abs(L-d[mk][0])<=3:S['Dimers']=d[mk][1]+(.033*zero(d[mk][0],L) if mk=='s' else -.026*(L-d[mk][0]))
    if b and mk=='m':S['BPI']=b['win']
    if b and mk=='s':S['BPI']=Phi((b['margin']+L)/11.1)
    if m:S['MacFax']=Phi(m['margin']/11.1) if mk=='m' else Phi((m['margin']+L)/11.1) if mk=='s' else Phi((m['total']+x['off']-L)/16.6)
    S={k:min(.99,max(.01,v)) for k,v in S.items()}
    pm=sum(S.values())/len(S); pm=pm if A else 1-pm; bl=.4*s+.6*pm; pr=x['price']; ed=bl-imp(pr)
    er=max(abs(s-x['p_sharp']),abs(pm-x['p_model']),abs(bl-x['p_blend']),abs(ed-x['edge'])); mx=max(mx,er)
    ok=er<2e-4 and set(S)==set(x['src']) and len(S)>=2 and (x['limit'] is None or bl-imp(x['limit'])>=.046-1e-4)
    if not ok: bad+=1; print('MISMATCH',x['matchup'],x['selection'],er,S,x['src'])
print(f'independent check: {len(D)} prices re-calculated, {bad} mismatches, largest difference {mx:.6f}')
