// Dec 22 E3: structure of public BettingPros leaderboard / prop record pages (rendered, no login, no key). One-off.
import { execFileSync } from 'node:child_process';
const get=u=>{try{return execFileSync('google-chrome',['--headless=new','--no-sandbox','--disable-gpu','--window-size=1400,4000','--virtual-time-budget=25000','--timeout=40000','--dump-dom',u],{maxBuffer:5e7,timeout:90000,stdio:['ignore','pipe','ignore']}).toString()}catch(e){return ''}};
for(const u of ['https://www.bettingpros.com/nba/accuracy/','https://www.bettingpros.com/nba/prop-record/']){const h=get(u);console.log('XX',u,h.length);
 console.log('XX hrefs',[...new Set([...h.matchAll(/href="([^"]*)"/g)].map(m=>m[1]).filter(x=>/accura|record|leader|user|profile|u\/|season|sort/i.test(x)))].slice(0,80).join(' '));
 console.log('XX options',[...h.matchAll(/<option[^>]*>[^<]*/g)].map(m=>m[0]).slice(0,60).join(' '));
 for(const m of h.matchAll(/<script(?![^>]*src)[^>]*>([\s\S]*?)<\/script>/g))if(/leaderboard|accuracy|record|win_pct|roi/i.test(m[1])&&m[1].length>200)console.log('XX script',m[1].length,m[1].replace(/\s+/g,' ').slice(0,700).replace(/(api[_-]?key["': ]+)[^"',]+/ig,'$1***'));
 for(const k of ['orwarded12','Props','2025-2026','5 ★']){const i=h.indexOf(k);console.log('XX near',k,i<0?'none':h.slice(Math.max(0,i-500),i+300).replace(/\s+/g,' '))}}
