const UA={'user-agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',accept:'text/html'};
for (const sport of ['ncaa-basketball','nfl-football']) {
  const r=await fetch(`https://www.sportsbookreview.com/betting-odds/${sport}/money-line/full-game/`,{headers:UA}); const t=await r.text();
  const m=t.match(/<script id="__NEXT_DATA__" type="application\/json">(.*?)<\/script>/s); const j=JSON.parse(m[1]);
  const rows=(j.props.pageProps.oddsTables||[]).flatMap(x=>x?.oddsTableModel?.gameRows||[]);
  const g=rows[0]; const dk=(g.oddsViews||[]).find(v=>v?.sportsbook==='draftkings'); const fd=(g.oddsViews||[]).find(v=>v?.sportsbook==='fanduel');
  console.log(sport,'DK oddsView:',JSON.stringify(dk).slice(0,1500)); console.log('FD oddsView:',JSON.stringify(fd).slice(0,800));
  console.log('gameView keys:',Object.keys(g.gameView).join(','));
  const links=[...t.matchAll(/https?:\/\/[^"'\s]*draftkings[^"'\s]*/g)].map(x=>x[0]); console.log('dk urls in html:',[...new Set(links)].slice(0,8).join('\n'));
}
