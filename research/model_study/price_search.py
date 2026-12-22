# S5: price-only prop search on OddsPapi snapshots. build <from> <to> <out.pkl>: one row per (game, player, stat, our book, our line, side, snapshot).
import sys,json,gzip,glob,os,math,collections,pickle
sys.argv,av=[sys.argv[0],'/tmp/sp/papi_props','1999-01-01','1999-01-02'],sys.argv[1:]
import season_bt as S
from statistics import NormalDist
ND=NormalDist(); inv=ND.inv_cdf; Phi=ND.cdf
def build(A,Z,out):
    rows=[]; names=json.load(open(f'{S.D}/catalog.json'))['names']
    for f in sorted(glob.glob(f'{S.D}/2*.json.gz')):
        d=os.path.basename(f)[:10]
        if not A<=d<=Z or not os.path.exists(f'{S.D}/box/{d}.json'): continue
        g=json.load(gzip.open(f)); bx={S.cn(b[2]):b for b in json.load(open(f'{S.D}/box/{d}.json'))}; H=g['hrs']; by=collections.defaultdict(dict)
        for k,v in g['rows'].items():
            pid,s,L,b=k.split('|'); n=names.get(pid)
            if n: by[(S.fl(n),s)][(b,float(L))]=v
        for (p,s),Q in by.items():
            q=bx.get(p)
            if not q or not q[7]: continue
            x=q[3+S.IX[s]]; snaps=[]
            def bad(b,i):   # Dec 22 data-quality filter (outcome-blind): one book cannot give a HIGHER line an equal or better Over chance -> mislabeled lines (e.g. PRA filed as points)
                P=sorted((L,(1/v[0][i])/(1/v[0][i]+1/v[1][i])) for (c,L),v in Q.items() if c==b and v[0][i] and v[1][i]); return any(P[j+1][1]>=P[j][1]-.005 for j in range(len(P)-1))
            for i in range(len(H)):   # each book's main line = the two-sided line closest to 50/50
                M={}
                for (b,L),v in Q.items():
                    if v[0][i] and v[1][i]:
                        a,c=1/v[0][i],1/v[1][i]; po=a/(a+c)
                        if b not in M or abs(po-.5)<abs(M[b][1]-.5): M[b]=(L,po,v[0][i],v[1][i])
                snaps.append({b:m for b,m in M.items() if not bad(b,i)})
            def sd(m): return math.sqrt(S.K[s]*max(m,.3)+(.15*m)**2)
            def mu(L,po):   # average implied by a book's line + no-vig price (half-point lines; whole numbers treated at the line)
                m=L
                for _ in range(4): m=L+inv(min(max(po,.03),.97))*sd(m)
                return m
            C=snaps[-1]
            for i,h in enumerate(H[:-1]):
                M=snaps[i]
                for b in S.MINE:
                    if b not in M: continue
                    L,po,o,u=M[b]; oth={c:mu(M[c][0],M[c][1]) for c in M if c!=b}
                    if len(oth)<3: continue
                    m=S.med(list(oth.values())); fo=1-Phi((L-m)/sd(m)); so=[M[c][1] for c in M if c!=b and M[c][0]==L]; ln=S.med([M[c][0] for c in M if c!=b])
                    c2=[C[c] for c in C if c!='pinnacle']; cl=None
                    if len(c2)>=3: mm=S.med([mu(c[0],c[1]) for c in c2]); cl=1-Phi((L-mm)/sd(mm))
                    for side in(0,1):
                        pr=(o,u)[side]; fr=fo if side==0 else 1-fo; w=0 if x==L else (pr-1 if (x>L)==(side==0) else -1)
                        rows.append((g['id'],d,p,s,b,L,side,h,pr,fr*pr-1,None if len(so)<3 else (S.med(so) if side==0 else 1-S.med(so))*pr-1,(ln-L)*(1 if side==0 else -1),None if cl is None else (cl if side==0 else 1-cl)*pr-1,w,len(oth),{c:(1-Phi((L-v)/sd(v)) if side==0 else Phi((L-v)/sd(v)))*pr-1 for c,v in oth.items()}))
    pickle.dump(rows,open(out,'wb')); print(out,len(rows),'rows',len({r[0] for r in rows}),'games')
if __name__=='__main__': build(*av)
