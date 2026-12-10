import fs from 'node:fs';
const t=JSON.parse(fs.readFileSync('auto/notify.json','utf8')).ntfy_topic;
const r=await fetch(`https://ntfy.sh/${t}`,{method:'POST',body:'Test from your +EV scanner. Real alerts look like this, with the bet, price, fair price and edge. Tapping opens the sportsbook; nothing is ever bet unless you place it.',headers:{Title:'Bet? TEST Rice +6.5 -105 @ FanDuel',Tags:'moneybag',Click:'https://sportsbook.fanduel.com/navigation/ncaab',Actions:'view, Open FanDuel, https://sportsbook.fanduel.com/navigation/ncaab'}});
console.log('ntfy',r.status,await r.text());
