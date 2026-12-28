# line_watch.json stays readable because two jobs outside this repo read the sportsbooks' own lines from it. It holds those lines only: no picks, no model numbers, no record.
# Everything else is in line_watch_full.json, which is locked. Run by line_watch_save.sh.
import json
D = json.load(open('line_watch_full.json')); K = ('lg', 't', 'h', 'a', 'bk')
json.dump({'schema': 'line_watch_lines_v1', 'note': 'Sportsbook lines only.', 'updated_at': D.get('updated_at'), 'games': {i: {k: x[k] for k in K if k in x} for i, x in D.get('games', {}).items()}}, open('line_watch.json', 'w'), indent=0)
