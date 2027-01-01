import sys; sys.path.insert(0,'research/model_study'); src=open('research/model_study/sog2_times.py').read().split("if __name__=='__main__':")[0]
def go(tag,edit,keys):
    g={}; s=src
    for a,b in edit: assert a in s,a; s=s.replace(a,b)
    exec(compile(s,'x','exec'),g)
    for k in keys:
        V=g['B'][k]
        if V: w=sum(v[1] for v in V); print(tag,k,f'{w}-{len(V)-w}',g['ci'](V,2),'| value',g['ci'](V,3),'| later value',g['ci']([v for v in V if v[4]>='2026-12-15'],3))
go('F1',[("f=1/(1+math.exp(-(n.lgt(m)+.5*(n.lgt(mod)-n.lgt(m)))))","f=n.blend(m,mod)"),('e[0]>=.02','e[0]>=.032')],[('draftkings',7),('draftkings','first')])
go('F2',[('e[0]>=.02','e[0]>=.04')],[('draftkings',7),('draftkings','first')])
go('F3',[("        for h in H:\n            t=t0","        if dt.datetime.fromtimestamp(t0,Z).hour<7 or dt.datetime.fromtimestamp(t0,Z).strftime('%Y-%m-%d')!=day: continue\n        for h in H:\n            t=t0")],[('draftkings','first'),('fanatics','first')])
