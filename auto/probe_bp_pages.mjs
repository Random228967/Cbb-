// Dec 22: read public BettingPros NBA accuracy pages as a normal browser would (no login, no API key). One-off.
import { execFileSync } from 'node:child_process';
const U=['https://www.bettingpros.com/nba/accuracy/','https://www.bettingpros.com/nba/accuracy/game/spread/','https://www.bettingpros.com/nba/prop-record/','https://www.bettingpros.com/accuracy/'];
for(const u of U){let h='';try{h=execFileSync('google-chrome',['--headless=new','--no-sandbox','--disable-gpu','--window-size=1400,4000','--virtual-time-budget=25000','--timeout=40000','--dump-dom',u],{maxBuffer:5e7,timeout:90000,stdio:['ignore','pipe','ignore']}).toString()}catch(e){console.log('XX fail',u,String(e.message).slice(0,150));continue}
const links=[...new Set([...h.matchAll(/href="([^"]*(?:accuracy|record|expert|leaderboard)[^"]*)"/g)].map(m=>m[1]))];
const t=h.replace(/<(script|style|svg)[\s\S]*?<\/\1>/g,' ').replace(/<\/(tr|li|p|h\d|div|option)>/g,'\n').replace(/<[^>]+>/g,' ').replace(/&nbsp;|&amp;/g,' ').replace(/[ \t]+/g,' ').split('\n').map(s=>s.trim()).filter(Boolean).join(' | ');
console.log('XX',u,'html',h.length,'text',t.length);for(let i=7000;i<Math.min(t.length,26000);i+=1500)console.log('XX',t.slice(i,i+1500));console.log('XX links',links.slice(0,60).join(' '))}
