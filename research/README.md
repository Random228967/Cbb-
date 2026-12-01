# CBB research data (free sources)

- `espn_open_close.csv.gz`: 20,719 games, Nov 2023 to Nov 2026, from ESPN's public odds feed. Opening and closing spread, total, moneyline and prices (DraftKings / ESPN BET). Spread is from the home side (negative = home favored).
- `ncaab_lines_2018-19_to_2024-25.csv`: 32,711 games with one pregame spread (and total from 2020-21), from ncaahoopR_data.
- Raw feed data: `espn/*.jsonl.gz`. Refill with the "Odds history collector" workflow on main.

Scripts: `extract_lines.py`, `backtest.py`, `features.py`, `hypotheses.py`, `parse_espn.py`, `open_tests.py`, `market_ratings.py`.
Stages used everywhere: build 2023-24, screen 2024-25, holdout 2025-26 + current season.
