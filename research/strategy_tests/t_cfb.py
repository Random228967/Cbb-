import sys; sys.path.insert(0,'/tmp/rt')
from load import *
d=load('cfb'); print('CFB games',len(d),d.groupby('season').size().to_dict(),'close spread',d.close_spread.notna().sum())
d=d[d.close_spread.notna()].copy(); d['hc']=ats_home(d); d['un']=ou_under(d)
fav=np.where(d.close_spread<0,d.hc,np.where(d.close_spread>0,1-d.hc,np.nan))
print('[CFB] favorites ATS',rate(fav),'| dogs',rate(1-fav))
nn=d[~d.neutral]; print('  home teams ATS (non-neutral)',rate(nn.hc),' | home dogs',rate(nn[nn.close_spread>0].hc))
for lo,hi in [(0,7),(7,14),(14,21),(21,60)]:
    y=d[(d.close_spread.abs()>lo)&(d.close_spread.abs()<=hi)]; f=np.where(y.close_spread<0,y.hc,1-y.hc); print(f'  favorites {lo}-{hi}:',rate(f))
for s,y in d.groupby('season'): f=np.where(y.close_spread<0,y.hc,1-y.hc); print('   ',s,'favorites',rate(f),'| home',rate(y[~y.neutral].hc))
NAT=['ABC','FOX','CBS','NBC']
nat=d[d.tv.str.contains('|'.join(NAT),na=False)]; oth=d[~d.tv.str.contains('|'.join(NAT),na=False)]
print('\n[CFB NATIONAL TV] over: ABC/FOX/CBS/NBC',rate(1-nat.un,nat.close_over_price),' | other',rate(1-oth.un,oth.close_over_price))
bw=d[d.stype==3]; print('[BOWLS] dogs ATS',rate(np.where(bw.close_spread<0,1-bw.hc,bw.hc)),'| unders',rate(bw.un))
