// Dec 22 E3: click through public BettingPros pages (no login, no key), slowly. One-off.
import { execSync } from 'node:child_process';
execSync('npm install --no-save --silent --prefix /tmp/pw playwright-core',{stdio:'ignore'});
const { chromium } = (await import('/tmp/pw/node_modules/playwright-core/index.js')).default;
const b=await chromium.launch({channel:'chrome'}),p=await b.newPage({viewport:{width:1400,height:3000}}),w=ms=>p.waitForTimeout(ms);
const txt=()=>p.evaluate(()=>document.body.innerText.replace(/\s*\n\s*/g,' | ').replace(/[ \t]+/g,' '));
const say=(l,t,n=9000)=>{console.log('XX @@',l,t.length);for(let i=0;i<Math.min(t.length,n);i+=1500)console.log('XX',t.slice(i,i+1500))};
const board=async()=>{const t=await txt();const i=t.indexOf('Rankings');return t.slice(i<0?0:i,(i<0?0:i)+7000)};
const pick=async(id,v)=>{await p.locator(`#${id}-opt-0`).first().waitFor({state:'attached',timeout:8000});const ok=await p.evaluate(([id,v])=>{const o=[...document.querySelectorAll(`[id^="${id}-opt-"]`)].find(x=>x.innerText.trim()===v||x.textContent.trim()===v);if(!o)return 0;o.scrollIntoView();o.click();return 1},[id,v]);await w(6000);return ok};

const rows=async()=>{const t=await txt();const a=t.lastIndexOf('RECORD WIN FOLLOW');return t.slice(a,t.indexOf('Click to go to homepage',a)).slice(0,4500)};
const cur=()=>p.evaluate(()=>document.querySelector('.tab--current')?.innerText+' | '+[...document.querySelectorAll('[id$="-select"]')].map(e=>e.innerText.trim()).join(' , '));
try{await p.goto('https://www.bettingpros.com/nba/accuracy/',{waitUntil:'domcontentloaded',timeout:60000});await w(9000);
 await p.locator('button.tab',{hasText:/^\s*Props\s*$/}).first().click({timeout:15000});await w(7000);
 console.log('XX TAB',await cur(),p.url());say('PROPS now',await rows());
 for(const v of ['2025-2026','Oct','Nov','Dec']){console.log('XX picked',v,await pick('period-select',v),await cur(),p.url());say('PROPS '+v,await rows())}
}catch(e){console.log('XX ERR',String(e).slice(0,500))}
try{await p.goto('https://www.bettingpros.com/nba/prop-record/',{waitUntil:'domcontentloaded',timeout:60000});await w(9000);
 const rec=async()=>{const t=await txt();const f=t.indexOf('Apply | '),g=t.indexOf('Performance by Market');return t.slice(f,f+170)+' ## '+t.slice(g,g+1500)};
 for(const s of ['All Stars','5','4','3','2','1']){await p.evaluate(s=>{const B=[...document.querySelectorAll('.pr-star-chip')];if(s==='All Stars')return B[0].click();const c=B.find(b=>b.getAttribute('aria-label')===s+' star picks');c.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}))},s);await w(5000);
  console.log('XX active',await p.evaluate(()=>[...document.querySelectorAll('.pr-star-chip[aria-pressed=true]')].map(e=>e.innerText).join(',')));say('REC '+s,await rec(),1800)}
 const info=await p.evaluate(()=>[...document.querySelectorAll('input')].filter(e=>e._flatpickr).map(e=>e.id+' min '+e._flatpickr.config.minDate+' max '+e._flatpickr.config.maxDate).join(' || '));console.log('XX cal',info);
 for(const [a,z] of [['2025-10-21','2026-04-12'],['2024-10-22','2025-04-13']]){console.log('XX range',a,z,await p.evaluate(([a,z])=>{const I=[...document.querySelectorAll('input')].filter(e=>e._flatpickr);[a,z].forEach((d,i)=>{const f=I[i]._flatpickr;f.setDate(d,true,'Y-m-d')});return I.map(e=>e.value).join(',')},[a,z]));await w(1000);
  await p.evaluate(()=>document.querySelector('.pr-date-range__apply').click());await w(7000);say('REC range '+a,await rec(),1800)}
}catch(e){console.log('XX ERR',String(e).slice(0,500))}
await b.close();
