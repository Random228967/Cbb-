import sys; sys.path.insert(0,'/tmp/rt')
from load import *
d=load('nhl'); print('NHL games',len(d),d.groupby('season').size().to_dict(),'ML close',d.close_ml_home.notna().sum(),'goalies',d.goalies.notna().sum())
d=d[(d.stype==2)&d.close_ml_home.notna()&d.goalies.notna()].sort_values('dt').copy()
def toi(s):
    try: m,sec=str(s).split(':'); return int(m)+int(sec)/60
    except: return 0
def starter(gl, team):
    for t in gl or []:
        if str(t.get('team'))==str(team) and t.get('g'):
            if len(t['g'])!=1: return 'PULLED'
            return max(t['g'], key=lambda a: toi((a.get('stats') or ['']*10)[9] if len(a.get('stats') or [])>9 else 0)).get('n')
    return None
cnt={}; rows=[]
for _,r in d.iterrows():
    info={}
    for s in ['home','away']:
        g=starter(r.goalies, r[f'{s}_id']); k=(r.season,r[f'{s}_abbr']); c=cnt.setdefault(k,{})
        tot=sum(c.values()); share=(c.get(g,0)/tot) if tot>=10 else np.nan
        info[s]=(g,share); 
    for s in ['home','away']:
        g,_=info[s]; k=(r.season,r[f'{s}_abbr']); cnt[k][g]=cnt[k].get(g,0)+1
    if 'PULLED' in (info['home'][0],info['away'][0]): continue
    rows.append({'season':r.season,'hs':info['home'][1],'as':info['away'][1],'margin':r.margin,'mlh':r.close_ml_home,'mla':r.close_ml_away,'un':np.nan if pd.isna(r.close_total) else (1.0 if r.total<r.close_total else 0.0 if r.total>r.close_total else np.nan),'up':r.close_under_price,'op':r.close_over_price})
x=pd.DataFrame(rows)
bk=[]
for _,r in x.iterrows():
    hb=r.hs<0.35; ab=r['as']<0.35
    if hb and not ab and r['as']>=0.5: bk.append({'season':r.season,'win':float(r.margin<0),'price':r.mla,'type':'home backup'})
    if ab and not hb and r.hs>=0.5: bk.append({'season':r.season,'win':float(r.margin>0),'price':r.mlh,'type':'away backup'})
b=pd.DataFrame(bk)
print('\n[NHL BACKUP GOALIE] bet the opponent of a team starting its backup (<35% of starts), close ML:',rate(b.win,b.price))
for t,y in b.groupby('type'): print('  ',t,rate(y.win,y.price))
for s,y in b.groupby('season'): print('  ',s,rate(y.win,y.price))
both=x[(x.hs<0.35)|(x['as']<0.35)]; print('  totals when a backup starts: over',rate(1-both.un,both.op))
print('  all NHL unders',rate(x.un,x.up))
