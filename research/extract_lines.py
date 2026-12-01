#!/usr/bin/env python3
"""Extract one row per game (spread, total, final score) from ncaahoopR_data pbp_logs.

usage: extract_lines.py <repo_dir> <season e.g. 2023-24> <out.csv>

home_favored_by: positive = home team favored (ESPN pregame line).
spread_on_grid: True when the spread is a multiple of 0.5 (looks like a real book line);
off-grid values (e.g. 9.2, -3.9) are model estimates ESPN-based tools fall back to.
"""
import csv, io, os, sys

repo, season, out = sys.argv[1], sys.argv[2], sys.argv[3]
root = os.path.join(repo, season, "pbp_logs")
rows, bad = [], 0
NA = {"", "NA", "nan", "NaN", "None"}


def num(v):
    if v is None or v in NA:
        return None
    try:
        return float(v)
    except ValueError:
        return None


for day in sorted(os.listdir(root)):
    dpath = os.path.join(root, day)
    if not os.path.isdir(dpath):
        continue
    for fn in sorted(os.listdir(dpath)):
        if not fn.endswith(".csv"):
            continue
        try:
            with open(os.path.join(dpath, fn), newline="", encoding="utf-8", errors="replace") as fh:
                data = list(csv.DictReader(fh))
            if not data:
                bad += 1
                continue
            first, last = data[0], data[-1]
            sp, tl = num(first.get("home_favored_by")), num(first.get("total_line"))
            hs, as_ = num(last.get("home_score")), num(last.get("away_score"))
            if hs is None or as_ is None:
                bad += 1
                continue
            rows.append({
                "season": season,
                "date": first.get("date") or day,
                "game_id": first.get("game_id") or fn[:-4],
                "home": first.get("home"),
                "away": first.get("away"),
                "home_favored_by": "" if sp is None else sp,
                "spread_on_grid": "" if sp is None else int(abs(sp * 2 - round(sp * 2)) < 1e-9),
                "total_line": "" if tl is None else tl,
                "home_score": int(hs),
                "away_score": int(as_),
            })
        except Exception:
            bad += 1

with open(out, "w", newline="", encoding="utf-8") as fh:
    w = csv.DictWriter(fh, fieldnames=list(rows[0].keys()))
    w.writeheader()
    w.writerows(rows)

n = len(rows)
has_sp = sum(1 for r in rows if r["home_favored_by"] != "")
grid = sum(1 for r in rows if r["spread_on_grid"] == 1)
has_tl = sum(1 for r in rows if r["total_line"] != "")
print(f"{season}: {n} games | spread {has_sp} ({has_sp/n:.0%}) | real-looking spread {grid} | total {has_tl} | unreadable {bad}")
