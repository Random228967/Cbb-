# EXPLORATORY after W3: hindsight split. Does the CLOSE miss absences? (today's box score = not knowable from this data)
import io,contextlib
with contextlib.redirect_stdout(io.StringIO()): exec(open('/tmp/w/w3.py').read())
print('all lined, by season: side with more NEW absences (played last game, out today; value in box units) faded')
def split():
    F={}
    for y in(2024,2025,2026,2027):
        B=BOX[str(y)]; H=collections.defaultdict(list)
        for g in M_.S[y]:
            b=B.get(str(g[0])); 
            if not b: continue
            r=[]
            for t in(g[2],g[3]):
                h=H[t]; now=b.get(str(t),[]); pl={x[0] for x in now if x[1]>0}; new=ret=0; nn=0
                if len(h)>=3:
                    al=collections.defaultdict(list)
                    for gm in h:
                        for a,mi,gs,st in gm:
                            if mi>0: al[a].append((mi,gs))
                    last={x[0] for x in h[-1] if x[1]>0}; rec={x[0] for gm in h[-8:] for x in gm if x[1]>0}
                    for a,v in al.items():
                        if len(v)>=3 and sum(q[0] for q in v)/len(v)>=15 and a in rec:
                            val=sum(q[1] for q in v)/len(v)/10
                            if a in last and a not in pl: new+=val; nn+=1
                            if a not in last and a in pl: ret+=val
                r.append((new,ret,nn))
                if pl: H[t].append(now)
            F[g[0]]=r
    return F
SF=split()
def rec(sel,T,ys,lab):
    X=[]
    for y,g,pr,m,n in O:
        if y not in ys or g[9] is None or g[10] is None or abs(g[9]-g[10])>12 or not g[9]: continue
        f=SF.get(g[0]); 
        if not f: continue
        d=sel(f)             # >0 = home healthier
        if abs(d)<T: continue
        s=1 if d>0 else -1; X.append(dict(d=g[1],o=s*(m+g[9]),c=s*(m+g[10]),mv=s*(g[9]-g[10])))
    if len(X)<15: print(lab,'n',len(X)); return
    k=lambda key:(lambda R:mean([x[key]>0 for x in R if x[key]])); lo,hi=boot(X,k('c')); 
    print(f'{lab}: n={len(X)} at open {k("o")(X):.1%}, at close {k("c")(X):.1%} [{lo:.1%},{hi:.1%}] avg cover margin at close {mean([x["c"] for x in X]):+.2f} [{boot(X,lambda R:mean([x["c"] for x in R]))[0]:+.2f}] line move {mean([x["mv"] for x in X]):+.2f}')
for ys,l in(((2024,),'23-24'),((2025,),'24-25'),((2026,),'25-26'),((2027,),'26-27'),((2024,2025,2026,2027),'ALL')):
    rec(lambda f:f[1][0]-f[0][0],.5,ys,f'NEW absences {l}')
A4=(2024,2025,2026,2027)
rec(lambda f:f[1][0]-f[0][0],1.0,A4,'NEW absences, 1.0+ (a star) ALL')
rec(lambda f:f[0][1]-f[1][1],.5,A4,'RETURNS ALL')
