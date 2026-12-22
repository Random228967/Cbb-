// Dec 22 E3: click through public BettingPros pages (no login, no key), slowly. One-off.
import { execSync } from 'node:child_process';
execSync('npm install --no-save --silent --prefix /tmp/pw playwright-core',{stdio:'ignore'});
const { chromium } = (await import('/tmp/pw/node_modules/playwright-core/index.js')).default;
const b=await chromium.launch({channel:'chrome'}),p=await b.newPage({viewport:{width:1400,height:3000}}),w=ms=>p.waitForTimeout(ms);
const txt=()=>p.evaluate(()=>document.body.innerText.replace(/\s*\n\s*/g,' | ').replace(/[ \t]+/g,' '));
const say=(l,t,n=9000)=>{console.log('XX @@',l,t.length);for(let i=0;i<Math.min(t.length,n);i+=1500)console.log('XX',t.slice(i,i+1500))};
const board=async()=>{const t=await txt();const i=t.indexOf('Rankings');return t.slice(i<0?0:i,(i<0?0:i)+7000)};
const pick=async(id,v)=>{await p.locator(`#${id}-opt-0`).first().waitFor({state:'attached',timeout:8000});const ok=await p.evaluate(([id,v])=>{const o=[...document.querySelectorAll(`[id^="${id}-opt-"]`)].find(x=>x.innerText.trim()===v||x.textContent.trim()===v);if(!o)return 0;o.scrollIntoView();o.click();return 1},[id,v]);await w(6000);return ok};
try{await p.goto('https://www.bettingpros.com/nba/accuracy/',{waitUntil:'domcontentloaded',timeout:60000});await w(9000);
 console.log('XX tabs',await p.evaluate(()=>[...document.querySelectorAll('button,[role=tab],label,a')].filter(e=>/^(Game Picks|Props|Parlays|All)$/.test(e.innerText?.trim())).map(e=>`${e.tagName}.${e.className}#${e.id}:${e.innerText.trim()}`).join(' || ')));
 await p.evaluate(()=>{const e=[...document.querySelectorAll('button,[role=tab],label,a')].filter(e=>e.innerText?.trim()==='Props'&&!/nav/i.test(e.className+e.id)&&!e.closest('nav,header'));if(e[0])e[0].click()});await w(7000);
 say('props this season '+p.url(),await board());
 console.log('XX picked',await pick('period-select','2025-2026'));say('props last season '+p.url(),await board());
 const us=await p.evaluate(()=>[...new Set([...document.querySelectorAll('a[href^="/u/"]')].map(a=>a.getAttribute('href')))]);console.log('XX users',us.length,us.join(' '));
 for(const u of us.slice(0,2)){await p.goto('https://www.bettingpros.com'+u,{waitUntil:'domcontentloaded',timeout:60000});await w(8000);say('profile '+u,(await txt()).slice(-6000),6000)}
}catch(e){console.log('XX ERR',String(e).slice(0,400))}
try{await p.goto('https://www.bettingpros.com/nba/prop-record/',{waitUntil:'domcontentloaded',timeout:60000});await w(9000);const rec=async()=>{const t=await txt();const i=t.indexOf('NBA Prop Record');return t.slice(i,i+2600)};
 say('record default',await rec(),2600);
 console.log('XX inputs',await p.evaluate(()=>[...document.querySelectorAll('input,button')].filter(e=>/date|star|apply|★/i.test(e.outerHTML.slice(0,300)+e.innerText)&&!e.closest('nav,header')).map(e=>e.outerHTML.replace(/\s+/g,' ').slice(0,220)).slice(0,14).join(' || ')));
}catch(e){console.log('XX ERR',String(e).slice(0,400))}
await b.close();
