# Running list of every paper test (Dec 23 2026, user: "keep a running list of all the paper tests you are doing somewhere").
# Reads the saved records and writes paper_tests.json (app, Results tab) + PAPER_TESTS.md. To add, pause or close a test, edit LIST below. Contest ideas and his friend's picks are private and never listed here.
import json, datetime as dt
def L(f):
    try: return json.load(open(f))
    except Exception: return {}
def wl(P): return sum(p.get('status') == 'WIN' for p in P), sum(p.get('status') == 'LOSS' for p in P)
def txt(w, l, extra=''): return f'{w}-{l}' + (f', {extra}' if extra else '') if w + l else 'No results yet'
def mv(r): return '' if not r or r.get('move') is None else f"line moved {r['move']:+.1f} pts our way" if r['move'] >= 0 else f"line moved {abs(r['move']):.1f} pts against us"
def rows():
    W = (L('ncaaw_model.json').get('record') or {}).get('main') or {}; A = L('ncaaw_absence.json'); AR, H = A.get('record') or {}, A.get('hindsight') or {}; O = L('line_watch_full.json').get('record') or {}
    Q = L('line_watch_full.json').get('openers') or []
    TR = {k: ((L('ncaaw_trank.json').get('record') or {}).get(k) or {}) for k in ('open', 'blend', 'morning')}
    S = (L('smallconf_ledger.json').get('record') or {}).get('all') or {}; SS = (L('smallconf_ledger.json').get('record') or {}).get('spreads') or {}; M = L('meac_ledger.json').get('record') or {}; E = [p for p in L('ev_ledger.json').get('picks', []) if p.get('league') == 'NCAAB']
    sp, ml = wl([p for p in E if p.get('mk') == 's']), wl([p for p in E if p.get('mk') == 'm']); alt = [r for r in L('alt_ledger.json').get('rows', []) if r.get('status') == 'GRADED']
    I = L('inj_ledger.json'); inj = wl(I.get('picks', [])); gap = wl([p for p in L('gap_ledger.json').get('picks', []) if (p.get('ev') or 0) >= .08]); T = wl(L('ev_testbooks_ledger.json').get('picks', []))
    ft = [r for r in L('fp_timing.json').get('rows', []) if r.get('status') in ('WIN', 'LOSS')]; dv, pr, so = (wl(L(f).get('picks', [])) for f in ('deriv_ledger.json', 'props_ledger.json', 'soccer_ledger.json'))
    lt = L('live_tests_ledger.json').get('picks', []); wind, goal = (wl([p for p in lt if p.get('test') == k]) for k in ('nfl_wind', 'nhl_goalie')); nr = wl([p for p in L('fp_ledger.json').get('picks', []) if p.get('new_rule')]); l3 = wl([p for p in L('fp_ledger.json').get('picks', []) if p.get('limit3')]); ihp = wl([p for p in L('fp_ledger.json').get('picks', []) if p.get('inj_paper')]); bump = (L('nba_bump.json').get('record') or {}).get('graded', 0)
    ag = wl([p for p in L('argon_ledger.json').get('picks', []) if p.get('v') == 'v2']); R = lambda n, need: dict(n=n, need=need)
    LT = [p for p in L('fp_ledger.json').get('limit_test', []) if not p.get('live')]; dc = lambda o: 1 + o / 100 if o > 0 else 1 + 100 / -o
    def lim(a):
        P = [p for p in LT if p['arm'] == a]; c = [p['close_p_market'] * dc(p['mine']['price']) - 1 for p in P if p.get('close_p_market') and not p.get('close_line_moved')]; w, l = wl(P); m = 100 * sum(c) / len(c) if c else 0
        return dict(now=txt(w, l, f"{sum(p.get('pnl') or 0 for p in P):+.1f} units" + (f", {abs(m):.1f}% {'better' if m > 0 else 'worse'} than the last price seen" if c else '')) + (f". {sum(p['status'] == 'OPEN' for p in P)} open" if any(p['status'] == 'OPEN' for p in P) else ''), **R(w + l, 100))
    def mins():
        U = [p for p in L('fp_ledger.json').get('picks', []) if p.get('min3') is not None]; A, B = [p for p in U if p.get('min_up')], [p for p in U if not p.get('min_up')]
        def one(P):
            w, l = wl(P); c = [p['close_p_market'] * dc((p.get('mine') or p['best'])['price']) - 1 for p in P if p['status'] in ('WIN', 'LOSS') and p.get('close_p_market') and not p.get('close_line_moved')]; m = 100 * sum(c) / len(c) if c else 0
            return txt(w, l, f"{sum(dc((p.get('mine') or p['best'])['price']) - 1 if p['status'] == 'WIN' else -1 if p['status'] == 'LOSS' else 0 for p in P):+.1f} units" + (f", {abs(m):.1f}% {'better' if m > 0 else 'worse'} than the last price seen" if c else ''))
        return (f'Flagged: {one(A)}. Other Unders: {one(B)}' if U else 'No results yet'), sum(wl(A))
    mt = mins()
    SG = L('nhl_sog_ledger.json'); sc = SG.get('compare') or {}; am = lambda o: f'{o:+d}'; BK = dict(draftkings='DraftKings', fanduel='FanDuel', fanatics='Fanatics', betmgm='BetMGM', betrivers='BetRivers')
    sgl = lambda p: f"{p['player']} {p['side']} {p['line']} shots, {am(p['price'])} {BK.get(p['book'], p['book'])} ({p['game']})" + (f". {'Won' if p['status'] == 'WIN' else 'Lost'}, had {p['shots']}" if p['status'] in ('WIN', 'LOSS') else '. Did not play' if p['status'] == 'VOID' else '')
    def sgr(arm):
        r = SG.get({'open': 'record_open', 'seven': 'record_seven', 'mgm': 'record_mgm', 'rivers': 'record_rivers'}.get(arm, 'record')) or {}; Q = [p for p in SG.get('picks', []) if p.get('arm', 'books') == arm]; d = max((p['day'] for p in Q if p['status'] != 'OPEN'), default=None)
        x = '; '.join(x for x in (f"{r['units']:+.1f} units" if r.get('n') else '', f"{abs(100 * r['clv']):.1f}% {'better' if r['clv'] > 0 else 'worse'} than the closing price" if r.get('clv') is not None else '') if x)
        pk = [('Open', [sgl(p) for p in sorted((p for p in Q if p['status'] == 'OPEN'), key=lambda p: p['commence_time'])]), ('Last graded night', [sgl(p) for p in Q if p['status'] != 'OPEN' and p['day'] == d])]
        return dict(now=txt(r.get('w', 0), r.get('l', 0), x), picks=[dict(title=t, rows=v[:15]) for t, v in pk if v], since='Dec 31', **R(r.get('n') or 0, 100))
    so_, sb_ = sgr('open'), sgr('books'); sb_['now'] += f". Our number was {'closer' if sc['model'] < sc['market'] else 'less close'} than the books' over {sc['n']} players" if sc.get('n', 0) >= 300 else ''
    NB, NR, ER = L('nba_paper.json'), L('night_ledger.json').get('record') or {}, L('early_ledger.json').get('record') or {}
    return [
     ('Running', [
      dict(name="Women's model", what='Our number against DraftKings and FanDuel, locked the morning of the game, 3+ points off', now=txt(W.get('w', 0), W.get('l', 0), mv(W)), since='Dec 22', **R(W.get('n') or 0, 100)),
      dict(name="Women's opening lines", what='Same model at the first number posted, if it lasts 5 minutes', now=txt(O.get('w', 0), O.get('l', 0), mv(O)) + (f'. {len(Q)} opened 3+ points off, {sum(bool(q.get("held")) for q in Q)} lasted 5 minutes' if Q else ''), since='Dec 23', **R(O.get('n') or 0, 100)),
      dict(name="Women's model 2 (T-Rank style)", what='Offense, defense and pace rating at the first number posted, 3+ points off, if it lasts 5 minutes', now=txt(TR['open'].get('w', 0), TR['open'].get('l', 0), mv(TR['open'])), since='Dec 25', **R(TR['open'].get('n') or 0, 100)),
      dict(name="Women's model 2, blended", what='Averaged with Warren Nolan Elo and Talisman Red, same rule', now=txt(TR['blend'].get('w', 0), TR['blend'].get('l', 0), mv(TR['blend'])), since='Dec 25', **R(TR['blend'].get('n') or 0, 100)),
      dict(name="Women's model 2, game morning", what="Same time and prices as Women's model, to compare the two", now=txt(TR['morning'].get('w', 0), TR['morning'].get('l', 0), mv(TR['morning'])), since='Dec 25', **R(TR['morning'].get('n') or 0, 100)),
      dict(name="Women's stars sitting out", what='Bet against a team when news says a star is out before tip', now=txt(AR.get('w', 0), AR.get('l', 0), mv(AR)) + (f". Stars who sat out: {H['stars_out']}, news reached us first on {H['flagged_before_tip']}" if H.get('stars_out') else ''), since='Dec 23', **R(AR.get('n') or 0, 100)),
      dict(name='Small-conference totals (MEAC included)', what='Our total at the first DraftKings number, 3+ points off', now=txt(S.get('w', 0), S.get('l', 0)), since='Dec 23', **R(S.get('n') or 0, 100)),
      dict(name='Small-conference spreads (MEAC included)', what='Our spread at the first DraftKings number, 3+ points off. Past test: 62-56, no profit, failed', now=txt(SS.get('w', 0), SS.get('l', 0)), since='Dec 31', **R(SS.get('n') or 0, 100)),
      dict(name='MEAC ratings, first version', what='Older MEAC number from scores only', now=txt(M.get('w', 0), M.get('l', 0)), since='Dec 21', **R(M.get('w', 0) + M.get('l', 0), 100)),
      dict(name="Men's college spreads", what='Same price rule as totals, no bets', now=txt(*sp), since='Dec 20', **R(sum(sp), None)),
      dict(name='Alternate lines', what='Whether another line at the same book is a better price on our picks', now=f'{len(alt)} picks checked', since='Dec', **R(len(alt), None)),
      dict(name='NBA opening totals', what='College totals method on NBA first lines. Past test: 133-115, no proven edge', now=txt(NB.get('w', 0), NB.get('l', 0), mv(NB)) + (f". Saw {NB['caught']} of {NB['games']} games open" if NB.get('games') else ''), since='Dec 23', **R(NB.get('w', 0) + NB.get('l', 0), 100)),
      dict(name='NBA props, 4% price limit', what='Props priced 3% to 4% worse than fair. No bets. Past test of these: 137-122 but 2.9% worse than the close, failed', since='Dec 26', **lim(4)),
      dict(name='NBA Unders, minutes check', what='Unders on players averaging 5+ more minutes in their last 3 games than projected, against all other Unders. Would skipping them help? Nothing is skipped yet', now=mt[0], since='Jan 2', **R(mt[1], 100)),
      dict(name='NBA teammate props after an injury', what='Props right after a rotation player is ruled out', now=f"{I.get('events') if isinstance(I.get('events'), int) else len(I.get('events') or [])} of 20 injuries; props {txt(*inj)}", since='Dec', **R(sum(inj), None)),
      dict(name='Off-market NBA props', what='Props priced far from the other books (8%+ edge)', now=txt(*gap), since='Dec', **R(sum(gap), 100)),
      dict(name='Caesars and BetRivers prices', what='Would our rule find better prices there', now=txt(*T), since='Dec', **R(sum(T), None)),
      dict(name='ARGON', what='Your new rules file: over 4% expected value, paper only', now=txt(*ag), since='Dec 29', **R(sum(ag), 100)),
      dict(name='NHL shots, opening price', what="Our shots number against DraftKings' first price of the day. Past test Oct to Dec: 527-371, +10.9%, but the rule was chosen on those games. No picks on injured players. No bets. Stats: MoneyPuck.com", **so_),
      dict(name='NHL shots, 7 AM price', what="DraftKings' price still up at about 7:25 AM ET, 4%+ edge. Past test Nov 20 to Dec 30: 67-44, worth 1.1% against the last price, just short of our bar. Read at 150, stops at 75 if it is not ahead of the last price. No bets. Stats: MoneyPuck.com", **{**sgr('seven'), 'since': 'Jan 1', **R((SG.get('record_seven') or {}).get('n') or 0, 150)}),
      dict(name='NHL shots at BetMGM, morning', what='Past test Nov 20 to Dec 30: 131-106, worth 1.1%. 2%+ edge at 7:25 AM ET, or 8:25 if it had no prices yet. Read at 100, stops at 50 if it is not ahead of DraftKings\' last price. No bets. Stats: MoneyPuck.com', **{**sgr('mgm'), 'since': 'Jan 2'}),
      dict(name='NHL shots at BetRivers, morning', what='No past test: the free price history lacks its Unders. 2%+ edge at 7:25 AM ET, or 8:25 if it had no prices yet. Read at 100, stops at 50 if it is not ahead of DraftKings\' last price. No bets. Stats: MoneyPuck.com', **{**sgr('rivers'), 'since': 'Jan 2'}),
      dict(name='NHL shots, near game time', what='Same number, 3.2%+ better than the other books at your 3 books, 1 to 3 hours before the game. No picks on injured players. No bets. Stats: MoneyPuck.com', **sb_)]),
     ('Real money, still being judged', [
      dict(name='Morning totals', what='Men\'s college totals, $30, one look at 7:15 AM ET ($15 and 9:30 to 11:30 before Dec 29)', now=txt((L('morning_ledger.json').get('record') or {}).get('w', 0), (L('morning_ledger.json').get('record') or {}).get('l', 0)), since='Dec 23', **R((L('morning_ledger.json').get('record') or {}).get('n') or 0, 100)),
      dict(name='Night-before totals', what='Men\'s college totals, $30, at the opening number the day before', now=txt(NR.get('w', 0), NR.get('l', 0)), since='Dec 23', **R(NR.get('n') or 0, 100)),
      dict(name='Early totals', what='Men\'s college totals, $15, at the opening number 2 to 7 days before. Went live without a paper test', now=txt(ER.get('w', 0), ER.get('l', 0)), since='Dec 25', **R(ER.get('n') or 0, 100)),
      dict(name='NBA props, new injury rule', what='Props the old injury rule would have held, $15 bets since Jan 1', now=txt(*nr), since='Dec 25', **R(sum(nr), 100)),
      dict(name='NBA props held for injury news', what='Held for a questionable key teammate and cleared under 2 hours before tip. Tracked, not bet', now=txt(*ihp), since='Dec 31', **R(sum(ihp), 100)),
      dict(name='NBA props, 3% price limit', what='Picks 2% to 3% worse than fair (live). Failed its past test', now=txt(*l3), since='Dec 26', **R(sum(l3), 100)),
      dict(name='NBA props, 3% limit on paper (Dec 28 only)', what='Props held back while the limit was 0% for one day. Closed. No bets', since='Dec 28', **lim(3)),
      dict(name='NBA backup bump', what='Role players when a regular is out, $15 bets since Jan 1', now=f'{bump} graded', since='Dec 22', **R(bump, 100)),
      dict(name='NFL wind unders', what='Half bets at 10+ mph wind', now=txt(*wind), since='Dec 13', **R(sum(wind), None)),
      dict(name='NHL backup goalies', what='Half bets against a backup goalie', now=txt(*goal), since='Dec 13', **R(sum(goal), None))]),
     ('Collecting data only', [
      dict(name='First-line timing', what="When DraftKings and FanDuel post college lines and how long the first number lasts", now='', since='Dec 23', n=None, need=None),
      dict(name='Price speed', what='How fast each book follows Pinnacle', now='', since='Dec 14', n=None, need=None),
      dict(name="Talisman Red women's predictions", what="A free model to compare with ours", now='', since='Dec 23', n=None, need=None),
      dict(name='Australia NBL totals', what='Early lines, to see if they can be bet', now='', since='Dec', n=None, need=None)]),
     ('Paused', [
      dict(name='NBA prop timing', what='Best time of day to bet a prop', now=f'{len(ft)} graded', since='Dec 16', n=len(ft), need=None),
      dict(name='Halves and team totals', what='Off to save credits', now=txt(*dv), since='Dec', n=sum(dv), need=None),
      dict(name='NBA props against other books', what='Off to save credits', now=txt(*pr), since='Dec', n=sum(pr), need=None),
      dict(name='English soccer', what='Off to save credits', now=txt(*so), since='Dec 14', n=sum(so), need=None)])], ml
if __name__ == '__main__':
    G, ml = rows(); now = dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%MZ'); out = dict(schema='paper_tests_v1', updated_at=now, groups=[dict(title=t, tests=x) for t, x in G]); json.dump(out, open('paper_tests.json', 'w'), indent=1)
    md = ['# Paper tests', '', f'Updates itself. Last update {now}. No test here places a bet. Contest ideas are private and not listed.', '']
    for t, x in G:
        md += [f'## {t}', '']
        for r in x: md.append(f"- **{r['name']}** (since {r['since']}): {r['what']}." + (f" {r['now']}." if r['now'] else '') + (f" {r['n']} of {r['need']} graded." if r['need'] else ''))
        md.append('')
    open('PAPER_TESTS.md', 'w').write('\n'.join(md)); print('\n'.join(md))
