import glob, gzip, json, pandas as pd, numpy as np
def load(sport):
    rows=[]
    for f in sorted(glob.glob(f'/tmp/od/research/espn2/{sport}/*.jsonl.gz')):
        for line in gzip.open(f,'rt'):
            if not line.strip(): continue
            g=json.loads(line); o=g.get('odds') or {}
            r={k:g.get(k) for k in ['day','id','date','season','stype','week','neutral','conf','indoor']}
            r['notes']=' | '.join(g.get('notes') or []); r['tv']=' | '.join(g.get('tv') or [])
            v=g.get('venue') or {}; r['city']=v.get('city'); r['state']=v.get('state')
            for s in ['home','away']:
                t=g.get(s) or {}; r[f'{s}_abbr']=t.get('abbr'); r[f'{s}_name']=t.get('name'); r[f'{s}_score']=t.get('score'); r[f'{s}_id']=t.get('id')
            for k,vv in o.items(): r[k]=vv
            r['officials']=g.get('officials'); r['goalies']=g.get('goalies'); wx=g.get('wx') or {}
            for k in ['wind','gust','temp','precip']: r[k]=wx.get(k)
            rows.append(r)
    d=pd.DataFrame(rows).drop_duplicates('id')
    d['dt']=pd.to_datetime(d.date,utc=True); d['et']=d.dt.dt.tz_convert('America/New_York'); d['etday']=d.et.dt.date
    d['margin']=d.home_score-d.away_score; d['total']=d.home_score+d.away_score
    return d.sort_values('dt').reset_index(drop=True)
dec=lambda o: np.where(np.asarray(o,float)>0,1+np.asarray(o,float)/100,1+100/np.abs(np.asarray(o,float)))
def ats_home(d):  # 1 home covers, 0 away covers, nan push/missing
    x=d.margin+d.close_spread
    return np.where(d.close_spread.isna(),np.nan,np.where(x>0,1.0,np.where(x<0,0.0,np.nan)))
def ou_under(d):
    return np.where(d.close_total.isna(),np.nan,np.where(d.total<d.close_total,1.0,np.where(d.total>d.close_total,0.0,np.nan)))
def rate(w, price=None):
    w=np.asarray(w,float); m=~np.isnan(w); n=m.sum()
    if n==0: return 'n=0'
    p=w[m].mean(); pr=np.full(n,-110.0) if price is None else np.where(np.isnan(np.asarray(price,float)[m]),-110,np.asarray(price,float)[m])
    roi=np.where(w[m]==1,dec(pr)-1,-1).mean(); z=(p-0.5)/np.sqrt(0.25/n)
    return f'n={n} win {100*p:.1f}% ROI {100*roi:+.1f}% (z={z:+.1f})'
