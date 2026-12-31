"""
ICE-EDGE v3.0 — Institutional-Grade NHL Shots on Goal (SOG) Quantitative Engine

Architecture:
  1. Zero-Leakage EV/PP/OT Spine (NHL Stats REST API + MoneyPuck micro-events)
  2. Positional Opponent Suppression + Goalie Rebound Profile + Dual Time-Decayed Ridge Rink Bias
  3. Separate EV & PP LightGBM Poisson Rate Engines with Exact `init_score=log(TOI)` Offsets
  4. Hierarchical Game-State Monte Carlo Simulator (5-State Script, 3v3 OT, 6v5 Pull, Ref PP, Pace Shock)
  5. Exact Two-Way Shin Devig + Out-of-Sample Concave Logit-Space Meta-Calibrator
  6. Rank-Copula Convex Correlated Quarter-Kelly Portfolio Optimizer
"""

from __future__ import annotations

import io
import time
import zipfile
from dataclasses import dataclass
from typing import Dict, List, Optional, Tuple

import lightgbm as lgb
import numpy as np
import pandas as pd
import requests
from scipy.optimize import brentq, minimize
from scipy.special import expit, gammaln, logit
from sklearn.linear_model import Ridge


@dataclass(frozen=True)
class IceEdgeV3Config:
    model_half_life_days: float = 150.0
    rink_half_life_days: float = 420.0
    prior_min_ev: float = 160.0
    prior_min_pp: float = 35.0
    n_sims: int = 2500
    game_pace_shape: float = 28.0
    early_exit_prob: float = 0.015
    ot_rate_mult: float = 1.65
    min_ev_floor: float = 0.032
    max_two_way_hold: float = 0.075
    min_american_odds: int = -190
    max_american_odds: int = 190
    min_exp_ev_toi: float = 8.5
    bankroll_baseline: float = 100.00
    kelly_fraction: float = 0.25
    max_bet_dollars: float = 4.00
    daily_cap_dollars: float = 15.00
    round_stake_to: float = 0.10


EV_FEATURES = [
    "eb_ev_sog60", "eb_ev_fen60", "sog_to_fen_ev", "toi_ev_ewm5",
    "toi_ev_role_delta", "opp_pos_sog_idx", "opp_goalie_rebound_idx",
    "rink_total_mult", "rink_home_bias_mult", "is_home", "is_b2b",
    "is_3in4", "fav_delta", "pregame_total", "is_defense", "linemate_boost_idx",
]

PP_FEATURES = [
    "eb_pp_sog60", "eb_pp_fen60", "toi_pp_ewm5", "is_pp1", "opp_pk_sog_idx",
    "opp_goalie_rebound_idx", "rink_total_mult", "is_home", "pregame_total", "is_defense",
]


def _paginate_nhl_stats(endpoint: str, season_id: int, page_size: int = 100) -> pd.DataFrame:
    url = f"https://api.nhle.com/stats/rest/en/skater/{endpoint}"
    cayenne = f"seasonId={season_id} and gameTypeId=2"
    session = requests.Session()
    rows, start = [], 0
    while True:
        params = {"isAggregate": "false", "isGame": "true", "start": start, "limit": page_size, "cayenneExp": cayenne}
        r = session.get(url, params=params, timeout=30)
        r.raise_for_status()
        batch = r.json().get("data", [])
        if not batch:
            break
        rows.extend(batch)
        if len(batch) < page_size:
            break
        start += page_size
        time.sleep(0.08)
    return pd.DataFrame(rows)


def fetch_nhl_ev_pp_spine(season_id: int) -> pd.DataFrame:
    toi_df = _paginate_nhl_stats("timeonice", season_id)
    sum_df = _paginate_nhl_stats("summary", season_id)
    toi_keep = [
        "gameId", "gameDate", "playerId", "skaterFullName", "positionCode",
        "teamAbbrev", "opponentTeamAbbrev", "homeRoad",
        "evTimeOnIce", "ppTimeOnIce", "shTimeOnIce", "otTimeOnIce", "timeOnIce",
    ]
    sum_keep = ["gameId", "playerId", "shots", "ppGoals"]
    df = toi_df[[c for c in toi_keep if c in toi_df.columns]].merge(
        sum_df[[c for c in sum_keep if c in sum_df.columns]], on=["gameId", "playerId"], how="inner"
    )
    df = df.rename(columns={
        "gameId": "game_id", "gameDate": "game_date", "playerId": "player_id",
        "skaterFullName": "player_name", "positionCode": "position",
        "teamAbbrev": "team", "opponentTeamAbbrev": "opp_team", "shots": "sog_total",
    })
    df["game_date"] = pd.to_datetime(df["game_date"])
    df["is_home"] = (df["homeRoad"] == "H").astype(int)
    df["arena"] = np.where(df["is_home"] == 1, df["team"], df["opp_team"])
    df["pos_group"] = np.where(df["position"] == "D", "D", "F")
    df["toi_ev_min"] = df["evTimeOnIce"].fillna(0.0) / 60.0
    df["toi_pp_min"] = df["ppTimeOnIce"].fillna(0.0) / 60.0
    df["toi_sh_min"] = df["shTimeOnIce"].fillna(0.0) / 60.0
    df["toi_ot_min"] = df.get("otTimeOnIce", pd.Series(0.0, index=df.index)).fillna(0.0) / 60.0
    return df[df["timeOnIce"] > 0].reset_index(drop=True)


def download_moneypuck_micro(seasons: List[int]) -> Tuple[pd.DataFrame, pd.DataFrame]:
    cols = [
        "game_id", "season", "isPlayoffGame", "isHomeTeam", "teamCode",
        "shooterPlayerId", "goalieIdForShot", "shotWasOnGoal", "shotRebound",
        "homeSkatersOnIce", "awaySkatersOnIce", "period",
    ]
    frames = []
    for yr in seasons:
        url = f"https://peter-tanner.com/moneypuck/downloads/shots_{yr}.zip"
        resp = requests.get(url, timeout=90)
        resp.raise_for_status()
        with zipfile.ZipFile(io.BytesIO(resp.content)) as zf:
            csv_name = [n for n in zf.namelist() if n.endswith(".csv")][0]
            frames.append(pd.read_csv(zf.open(csv_name), usecols=lambda c: c in cols))

    shots = pd.concat(frames, ignore_index=True)
    shots = shots[(shots["isPlayoffGame"] == 0) & (shots["period"] <= 4)].copy()
    shots["shotWasOnGoal"] = shots["shotWasOnGoal"].astype(int)
    shots["shotRebound"] = shots["shotRebound"].fillna(0).astype(int)
    if shots["game_id"].max() < 1_000_000:
        shots["game_id"] = shots["season"].astype(int) * 1_000_000 + shots["game_id"].astype(int)

    shoot_sk = np.where(shots["isHomeTeam"] == 1, shots["homeSkatersOnIce"], shots["awaySkatersOnIce"])
    opp_sk = np.where(shots["isHomeTeam"] == 1, shots["awaySkatersOnIce"], shots["homeSkatersOnIce"])
    shots["is_ot"] = (shots["period"] == 4).astype(int)
    shots["is_pp"] = ((shoot_sk > opp_sk) & (shots["is_ot"] == 0)).astype(int)
    shots["is_ev"] = ((shoot_sk == opp_sk) & (shots["is_ot"] == 0)).astype(int)
    shots["ev_sog"] = shots["shotWasOnGoal"] * shots["is_ev"]
    shots["pp_sog"] = shots["shotWasOnGoal"] * shots["is_pp"]
    shots["ot_sog"] = shots["shotWasOnGoal"] * shots["is_ot"]

    skater_micro = (
        shots.groupby(["game_id", "shooterPlayerId"], as_index=False)
        .agg(ev_sog=("ev_sog", "sum"), ev_fen=("is_ev", "sum"), pp_sog=("pp_sog", "sum"), pp_fen=("is_pp", "sum"), ot_sog=("ot_sog", "sum"))
        .rename(columns={"shooterPlayerId": "player_id"})
    )
    g_shots = shots[shots["goalieIdForShot"].notna() & (shots["shotWasOnGoal"] == 1)].copy()
    goalie_micro = (
        g_shots.groupby(["game_id", "goalieIdForShot"], as_index=False)
        .agg(goalie_sog_faced=("shotWasOnGoal", "sum"), goalie_rebounds=("shotRebound", "sum"))
        .rename(columns={"goalieIdForShot": "goalie_id"})
    )
    goalie_micro["goalie_id"] = goalie_micro["goalie_id"].astype(int)
    return skater_micro, goalie_micro


def fit_weighted_dual_rink_bias(
    team_games_past: pd.DataFrame,
    ref_date: pd.Timestamp,
    half_life_days: float = 420.0,
    ridge_alpha: float = 30.0,
) -> Tuple[Dict[str, float], Dict[str, float]]:
    if len(team_games_past) < 250:
        return {}, {}
    df = team_games_past.copy()
    y = np.log(df["team_sog"].clip(lower=1.0).values)
    age_days = (ref_date - df["game_date"]).dt.days.clip(lower=0).values
    w = np.power(0.5, age_days / half_life_days)
    X_off = pd.get_dummies(df["team"], prefix="off", dtype=float)
    X_def = pd.get_dummies(df["opp_team"], prefix="def", dtype=float)
    X_rink_all = pd.get_dummies(df["arena"], prefix="rink_all", dtype=float)
    X_rink_home = pd.get_dummies(df["arena"], prefix="rink_home", dtype=float).mul(df["is_home"].values, axis=0)
    X = pd.concat([X_off, X_def, X_rink_all, X_rink_home, df[["is_home"]].astype(float)], axis=1)
    model = Ridge(alpha=ridge_alpha, fit_intercept=True)
    model.fit(X.values, y, sample_weight=w)
    coefs = pd.Series(model.coef_, index=X.columns)
    all_c = coefs[[c for c in coefs.index if c.startswith("rink_all_")]]
    home_c = coefs[[c for c in coefs.index if c.startswith("rink_home_")]]
    all_c = all_c - all_c.mean()
    home_c = home_c - home_c.mean()
    return (
        {k.replace("rink_all_", ""): float(np.exp(v)) for k, v in all_c.items()},
        {k.replace("rink_home_", ""): float(np.exp(v)) for k, v in home_c.items()},
    )


def build_v3_feature_panel(
    spine: pd.DataFrame,
    skater_micro: pd.DataFrame,
    goalie_micro: pd.DataFrame,
    game_context: pd.DataFrame,
    cfg: IceEdgeV3Config,
) -> pd.DataFrame:
    df = (
        spine.merge(skater_micro, on=["game_id", "player_id"], how="left")
        .merge(game_context, on=["game_id", "team"], how="left")
        .sort_values(["game_date", "game_id", "player_id"])
        .reset_index(drop=True)
    )
    for c in ["ev_sog", "ev_fen", "pp_sog", "pp_fen", "ot_sog"]:
        df[c] = df[c].fillna(0).astype(int)
    df["ev_fen"] = np.maximum(df["ev_fen"], df["ev_sog"])
    df["pp_fen"] = np.maximum(df["pp_fen"], df["pp_sog"])

    daily_pos = (
        df.groupby(["pos_group", "game_date"], as_index=False)[
            ["ev_sog", "ev_fen", "toi_ev_min", "pp_sog", "pp_fen", "toi_pp_min"]
        ].sum()
        .sort_values(["pos_group", "game_date"])
    )
    for col in ["ev_sog", "ev_fen", "toi_ev_min", "pp_sog", "pp_fen", "toi_pp_min"]:
        daily_pos[f"cum_{col}"] = daily_pos.groupby("pos_group")[col].transform(lambda s: s.cumsum().shift(1))
    daily_pos["prior_ev_sog60"] = (60.0 * daily_pos["cum_ev_sog"] / daily_pos["cum_toi_ev_min"].clip(lower=1.0)).fillna(6.8)
    daily_pos["prior_ev_fen60"] = (60.0 * daily_pos["cum_ev_fen"] / daily_pos["cum_toi_ev_min"].clip(lower=1.0)).fillna(9.6)
    daily_pos["prior_pp_sog60"] = (60.0 * daily_pos["cum_pp_sog"] / daily_pos["cum_toi_pp_min"].clip(lower=1.0)).fillna(14.0)
    daily_pos["prior_pp_fen60"] = (60.0 * daily_pos["cum_pp_fen"] / daily_pos["cum_toi_pp_min"].clip(lower=1.0)).fillna(20.0)

    df = df.merge(
        daily_pos[["pos_group", "game_date", "prior_ev_sog60", "prior_ev_fen60", "prior_pp_sog60", "prior_pp_fen60"]],
        on=["pos_group", "game_date"], how="left"
    )

    grp = df.groupby("player_id", group_keys=False)
    df["toi_ev_ewm5"] = grp["toi_ev_min"].transform(lambda s: s.shift(1).ewm(span=5, min_periods=1).mean())
    df["toi_ev_ewm20"] = grp["toi_ev_min"].transform(lambda s: s.shift(1).ewm(span=20, min_periods=1).mean())
    df["toi_ev_role_delta"] = df["toi_ev_ewm5"] - df["toi_ev_ewm20"]
    df["exp_toi_ev"] = (0.65 * df["toi_ev_ewm5"] + 0.35 * df["toi_ev_ewm20"]).clip(lower=1.0)

    df["toi_pp_ewm5"] = grp["toi_pp_min"].transform(lambda s: s.shift(1).ewm(span=5, min_periods=1).mean()).fillna(0.0)
    df["toi_pp_ewm20"] = grp["toi_pp_min"].transform(lambda s: s.shift(1).ewm(span=20, min_periods=1).mean()).fillna(0.0)
    df["exp_toi_pp"] = (0.70 * df["toi_pp_ewm5"] + 0.30 * df["toi_pp_ewm20"]).clip(lower=0.0)
    df["is_pp1"] = (
        df["is_pp1_confirmed"].fillna((df["toi_pp_ewm5"] >= 2.2).astype(int)).astype(int)
        if "is_pp1_confirmed" in df.columns else (df["toi_pp_ewm5"] >= 2.2).astype(int)
    )

    ewm_ev_sog = grp["ev_sog"].transform(lambda s: s.shift(1).ewm(span=35, min_periods=1).sum())
    ewm_ev_fen = grp["ev_fen"].transform(lambda s: s.shift(1).ewm(span=35, min_periods=1).sum())
    ewm_ev_toi = grp["toi_ev_min"].transform(lambda s: s.shift(1).ewm(span=35, min_periods=1).sum())
    df["eb_ev_sog60"] = 60.0 * (ewm_ev_sog + (cfg.prior_min_ev / 60.0) * df["prior_ev_sog60"]) / (ewm_ev_toi + cfg.prior_min_ev)
    df["eb_ev_fen60"] = 60.0 * (ewm_ev_fen + (cfg.prior_min_ev / 60.0) * df["prior_ev_fen60"]) / (ewm_ev_toi + cfg.prior_min_ev)
    df["sog_to_fen_ev"] = (df["eb_ev_sog60"] / df["eb_ev_fen60"].clip(lower=0.5)).clip(0.45, 0.90)

    ewm_pp_sog = grp["pp_sog"].transform(lambda s: s.shift(1).ewm(span=45, min_periods=1).sum())
    ewm_pp_fen = grp["pp_fen"].transform(lambda s: s.shift(1).ewm(span=45, min_periods=1).sum())
    ewm_pp_toi = grp["toi_pp_min"].transform(lambda s: s.shift(1).ewm(span=45, min_periods=1).sum())
    df["eb_pp_sog60"] = 60.0 * (ewm_pp_sog + (cfg.prior_min_pp / 60.0) * df["prior_pp_sog60"]) / (ewm_pp_toi + cfg.prior_min_pp)
    df["eb_pp_fen60"] = 60.0 * (ewm_pp_fen + (cfg.prior_min_pp / 60.0) * df["prior_pp_fen60"]) / (ewm_pp_toi + cfg.prior_min_pp)

    opp_pos = (
        df.groupby(["game_date", "game_id", "opp_team", "pos_group"], as_index=False)
        .agg(pos_ev_sog=("ev_sog", "sum"))
        .sort_values(["opp_team", "pos_group", "game_date", "game_id"])
    )
    opp_pos["opp_pos_roll25"] = opp_pos.groupby(["opp_team", "pos_group"])["pos_ev_sog"].transform(lambda s: s.shift(1).rolling(25, min_periods=5).mean())
    lg_pos_day = opp_pos.groupby(["pos_group", "game_date"], as_index=False)["pos_ev_sog"].mean().sort_values(["pos_group", "game_date"])
    lg_pos_day["lg_pos_mean"] = lg_pos_day.groupby("pos_group")["pos_ev_sog"].transform(lambda s: s.expanding().mean().shift(1)).fillna(15.0)
    opp_pos = opp_pos.merge(lg_pos_day[["pos_group", "game_date", "lg_pos_mean"]], on=["pos_group", "game_date"], how="left")
    opp_pos["opp_pos_sog_idx"] = (opp_pos["opp_pos_roll25"] / opp_pos["lg_pos_mean"]).fillna(1.0).clip(0.75, 1.30)

    opp_pk = (
        df.groupby(["game_date", "game_id", "opp_team"], as_index=False)
        .agg(pp_sog_allowed=("pp_sog", "sum"), pp_min_faced=("toi_pp_min", "sum"))
        .sort_values(["opp_team", "game_date", "game_id"])
    )
    opp_pk["pk_sog60"] = 60.0 * opp_pk["pp_sog_allowed"] / (opp_pk["pp_min_faced"] / 5.0).clip(lower=0.5)
    opp_pk["opp_pk_roll25"] = opp_pk.groupby("opp_team")["pk_sog60"].transform(lambda s: s.shift(1).rolling(25, min_periods=5).mean())
    opp_pk["opp_pk_sog_idx"] = (opp_pk["opp_pk_roll25"] / 52.0).fillna(1.0).clip(0.70, 1.35)

    g_dates = df[["game_id", "game_date"]].drop_duplicates()
    gm = goalie_micro.merge(g_dates, on="game_id", how="inner").sort_values(["goalie_id", "game_date", "game_id"])
    g_grp = gm.groupby("goalie_id", group_keys=False)
    g_reb = g_grp["goalie_rebounds"].transform(lambda s: s.shift(1).ewm(span=25, min_periods=1).sum())
    g_sog = g_grp["goalie_sog_faced"].transform(lambda s: s.shift(1).ewm(span=25, min_periods=1).sum())
    gm["goalie_reb_rate"] = (g_reb + 300.0 * 0.075) / (g_sog + 300.0)
    gm["opp_goalie_rebound_idx"] = (gm["goalie_reb_rate"] / 0.075).fillna(1.0).clip(0.80, 1.25)

    team_games = (
        df.groupby(["game_date", "game_id", "team", "opp_team", "arena", "is_home"], as_index=False)
        .agg(team_sog=("sog_total", "sum"), team_pp_min=("toi_pp_min", lambda s: s.sum() / 5.0))
        .sort_values(["game_date", "game_id"])
    )
    tgrp = team_games.groupby("team")["game_date"]
    team_games["is_b2b"] = ((team_games["game_date"] - tgrp.shift(1)).dt.days == 1).astype(int)
    team_games["is_3in4"] = ((team_games["game_date"] - tgrp.shift(2)).dt.days <= 3).astype(int)
    team_games["team_pp_drawn_25"] = team_games.groupby("team")["team_pp_min"].transform(lambda s: s.shift(1).rolling(25, min_periods=5).mean()).fillna(5.2)
    team_games["opp_pp_taken_25"] = team_games.groupby("opp_team")["team_pp_min"].transform(lambda s: s.shift(1).rolling(25, min_periods=5).mean()).fillna(5.2)

    team_games["ym"] = team_games["game_date"].dt.to_period("M")
    rink_rows = []
    for ym in sorted(team_games["ym"].unique()):
        past = team_games[team_games["ym"] < ym]
        cur = team_games[team_games["ym"] == ym][["game_id", "team", "arena", "is_home"]].copy()
        ref_dt = past["game_date"].max() if not past.empty else pd.Timestamp("2020-01-01")
        tot_map, home_map = fit_weighted_dual_rink_bias(past, ref_dt, cfg.rink_half_life_days)
        cur["rink_total_mult"] = cur["arena"].map(tot_map).fillna(1.0)
        cur["rink_home_bias_mult"] = np.where(cur["is_home"] == 1, cur["arena"].map(home_map).fillna(1.0), 1.0)
        rink_rows.append(cur[["game_id", "team", "rink_total_mult", "rink_home_bias_mult"]])
    rink_df = pd.concat(rink_rows, ignore_index=True)

    df = (
        df.merge(opp_pos[["game_id", "opp_team", "pos_group", "opp_pos_sog_idx"]], on=["game_id", "opp_team", "pos_group"], how="left")
        .merge(opp_pk[["game_id", "opp_team", "opp_pk_sog_idx"]], on=["game_id", "opp_team"], how="left")
        .merge(gm[["game_id", "goalie_id", "opp_goalie_rebound_idx"]].rename(columns={"goalie_id": "opp_starter_goalie_id"}), on=["game_id", "opp_starter_goalie_id"], how="left")
        .merge(team_games[["game_id", "team", "is_b2b", "is_3in4", "team_pp_drawn_25", "opp_pp_taken_25"]], on=["game_id", "team"], how="left")
        .merge(rink_df, on=["game_id", "team"], how="left")
    )
    df["opp_goalie_rebound_idx"] = df["opp_goalie_rebound_idx"].fillna(1.0)
    df["ref_penalties_idx"] = df.get("ref_penalties_idx", pd.Series(1.0, index=df.index)).fillna(1.0)
    df["linemate_boost_idx"] = df.get("linemate_boost_idx", pd.Series(1.0, index=df.index)).fillna(1.0)
    df["lineup_shock_flag"] = df.get("lineup_shock_flag", pd.Series(0, index=df.index)).fillna(0).astype(int)
    df["fav_delta"] = df["pregame_win_prob"].fillna(0.50) - 0.50
    df["pregame_total"] = df["pregame_total"].fillna(6.0)
    df["is_defense"] = (df["pos_group"] == "D").astype(int)
    df["archetype"] = np.where(df["is_defense"] == 1, np.where(df["is_pp1"] == 1, "PP1_D", "EV_D"), np.where(df["is_pp1"] == 1, "PP1_F", "EV_F"))
    return df.dropna(subset=["toi_ev_ewm5", "eb_ev_sog60"]).reset_index(drop=True)


class StateRateEngine:
    def __init__(self, cfg: IceEdgeV3Config):
        self.cfg = cfg
        self.ev_model: Optional[lgb.LGBMRegressor] = None
        self.pp_model: Optional[lgb.LGBMRegressor] = None
        self.resid_alpha: Dict[str, float] = {}

    def _decay_weights(self, dates: pd.Series, ref_date: pd.Timestamp) -> np.ndarray:
        age = (ref_date - dates).dt.days.clip(lower=0).values
        return np.power(0.5, age / self.cfg.model_half_life_days)

    def _make_lgb(self) -> lgb.LGBMRegressor:
        return lgb.LGBMRegressor(
            objective="poisson", n_estimators=320, learning_rate=0.03, num_leaves=15,
            min_child_samples=140, subsample=0.80, colsample_bytree=0.80,
            reg_alpha=3.0, reg_lambda=8.0, random_state=42, verbose=-1,
        )

    def fit(self, train_df: pd.DataFrame) -> "StateRateEngine":
        ref_date = train_df["game_date"].max()
        cutoff = train_df["game_date"].quantile(0.82)
        core = train_df[train_df["game_date"] <= cutoff]
        cal = train_df[train_df["game_date"] > cutoff]

        ev_core, pp_core = self._fit_pair(core, cutoff)
        ev_rate_cal = np.exp(ev_core.predict(cal[EV_FEATURES], raw_score=True))
        pp_rate_cal = np.exp(pp_core.predict(cal[PP_FEATURES], raw_score=True))
        mu_given_realized_toi = (
            ev_rate_cal * cal["toi_ev_min"].values
            + pp_rate_cal * cal["toi_pp_min"].values
            + ev_rate_cal * self.cfg.ot_rate_mult * cal["toi_ot_min"].values
        )
        cal_w = self._decay_weights(cal["game_date"], ref_date)

        for arch in ["PP1_F", "EV_F", "PP1_D", "EV_D"]:
            m = (cal["archetype"] == arch).values
            self.resid_alpha[arch] = self._fit_alpha_mle(cal["sog_total"].values[m], mu_given_realized_toi[m], cal_w[m]) if m.sum() >= 250 else 0.06

        self.ev_model, self.pp_model = self._fit_pair(train_df, ref_date)
        return self

    def _fit_pair(self, df: pd.DataFrame, ref_date: pd.Timestamp):
        ev_df = df[df["toi_ev_min"] >= 1.0]
        ev_mdl = self._make_lgb()
        ev_mdl.fit(ev_df[EV_FEATURES], ev_df["ev_sog"].values, sample_weight=self._decay_weights(ev_df["game_date"], ref_date), init_score=np.log(ev_df["toi_ev_min"].values))
        pp_df = df[df["toi_pp_min"] >= 0.30]
        pp_mdl = self._make_lgb()
        pp_mdl.fit(pp_df[PP_FEATURES], pp_df["pp_sog"].values, sample_weight=self._decay_weights(pp_df["game_date"], ref_date), init_score=np.log(pp_df["toi_pp_min"].values))
        return ev_mdl, pp_mdl

    @staticmethod
    def _fit_alpha_mle(y: np.ndarray, mu: np.ndarray, w: np.ndarray) -> float:
        mu = np.clip(mu, 1e-4, None)
        def nll(alpha: float) -> float:
            r = 1.0 / alpha
            ll = gammaln(y + r) - gammaln(r) - gammaln(y + 1.0) + r * np.log(r / (r + mu)) + y * np.log(mu / (r + mu))
            return -float(np.sum(w * ll))
        return float(minimize(lambda x: nll(x[0]), x0=[0.06], bounds=[(1e-4, 0.80)], method="L-BFGS-B").x[0])

    def predict_rates(self, df: pd.DataFrame) -> pd.DataFrame:
        out = df.copy()
        out["lambda_ev_per_min"] = np.clip(np.exp(self.ev_model.predict(df[EV_FEATURES], raw_score=True)), 0.005, 0.45)
        out["lambda_pp_per_min"] = np.clip(np.exp(self.pp_model.predict(df[PP_FEATURES], raw_score=True)), 0.010, 0.85)
        out["resid_alpha"] = out["archetype"].map(self.resid_alpha).fillna(0.06)
        return out


def _game_script_probs(home_win_prob: float, game_total: float) -> np.ndarray:
    closeness = 1.0 - 2.0 * abs(home_win_prob - 0.50)
    p_ot = np.clip(0.155 + 0.095 * closeness - 0.018 * (game_total - 6.0), 0.12, 0.28)
    p_reg_home = np.clip(home_win_prob - 0.5 * p_ot, 0.05, 0.90)
    p_reg_away = np.clip(1.0 - p_ot - p_reg_home, 0.05, 0.90)
    blowout_share = np.clip(0.52 + 0.12 * (1.0 - closeness) + 0.04 * (game_total - 6.0), 0.45, 0.78)
    probs = np.array([
        p_reg_home * blowout_share, p_reg_home * (1.0 - blowout_share), p_ot,
        p_reg_away * (1.0 - blowout_share), p_reg_away * blowout_share,
    ])
    return probs / probs.sum()


def simulate_slate_hierarchical(slate_df: pd.DataFrame, cfg: IceEdgeV3Config) -> Tuple[pd.DataFrame, Dict[int, np.ndarray]]:
    M = cfg.n_sims
    sim_counts: Dict[int, np.ndarray] = {}
    sim_mu = np.zeros(len(slate_df))
    sim_sd = np.zeros(len(slate_df))

    for gid, gdf in slate_df.groupby("game_id"):
        # Deterministic per-game seed for bit-identical single-game re-runs
        rng = np.random.default_rng(int(gid) % (2**32))
        home_rows = gdf[gdf["is_home"] == 1]
        h_wp = float(home_rows["pregame_win_prob"].iloc[0]) if not home_rows.empty else 0.50
        g_tot = float(gdf["pregame_total"].iloc[0])
        ref_idx = float(gdf["ref_penalties_idx"].iloc[0])

        states = rng.choice(5, size=M, p=_game_script_probs(h_wp, g_tot))
        is_ot = (states == 2)
        z_game = rng.gamma(shape=cfg.game_pace_shape, scale=1.0 / cfg.game_pace_shape, size=M)

        team_pp_scale = {}
        for t, tdf in gdf.groupby("team"):
            base_pp = 0.5 * (float(tdf["team_pp_drawn_25"].iloc[0]) + float(tdf["opp_pp_taken_25"].iloc[0])) * ref_idx
            pp_m = rng.gamma(shape=5.0, scale=max(base_pp, 1.5) / 5.0, size=M)
            team_pp_scale[t] = pp_m / max(base_pp, 1.5)

        for idx, row in gdf.iterrows():
            is_h = int(row["is_home"]) == 1
            lead_big = (states == 0) if is_h else (states == 4)
            lead_close = (states == 1) if is_h else (states == 3)
            trail_close = (states == 3) if is_h else (states == 1)
            trail_big = (states == 4) if is_h else (states == 0)
            is_top_role = (row["exp_toi_ev"] >= 14.5) if row["is_defense"] == 0 else (row["exp_toi_ev"] >= 18.5)

            ev_script_mult = np.ones(M)
            if is_top_role:
                ev_script_mult = np.where(lead_big, 0.91, ev_script_mult)
                ev_script_mult = np.where(lead_close, 0.97, ev_script_mult)
                ev_script_mult = np.where(trail_close, 1.09, ev_script_mult)
                ev_script_mult = np.where(trail_big, 1.04, ev_script_mult)
            else:
                ev_script_mult = np.where(lead_big, 1.06, ev_script_mult)
                ev_script_mult = np.where(trail_close, 0.93, ev_script_mult)

            toi_noise = np.clip(rng.normal(1.0, 0.11, size=M), 0.55, 1.40)
            early_exit = rng.uniform(0.0, 1.0, size=M) < cfg.early_exit_prob
            exit_frac = np.where(early_exit, rng.uniform(0.15, 0.65, size=M), 1.0)
            toi_ev_m = row["exp_toi_ev"] * ev_script_mult * toi_noise * exit_frac
            toi_pp_m = row["exp_toi_pp"] * team_pp_scale[row["team"]] * exit_frac
            ot_exp = 1.65 if is_top_role else 0.15
            toi_ot_m = np.where(is_ot, rng.exponential(scale=ot_exp, size=M).clip(0.0, 4.5), 0.0) * exit_frac
            rate_script = np.where(trail_close | trail_big, 1.055, np.where(lead_big, 0.935, 1.0))

            lam_total = z_game * (
                row["lambda_ev_per_min"] * rate_script * toi_ev_m
                + row["lambda_pp_per_min"] * toi_pp_m
                + row["lambda_ev_per_min"] * cfg.ot_rate_mult * toi_ot_m
            )
            alpha_r = max(float(row["resid_alpha"]), 1e-4)
            nu = rng.gamma(shape=1.0 / alpha_r, scale=alpha_r, size=M)
            y_sim = rng.poisson(np.clip(lam_total * nu, 1e-6, 40.0))
            sim_counts[idx] = y_sim
            sim_mu[idx] = float(y_sim.mean())
            sim_sd[idx] = float(y_sim.std())

    out = slate_df.copy()
    out["sim_mu"] = sim_mu
    out["sim_sd"] = sim_sd
    return out, sim_counts


def american_to_q_b(odds: float) -> Tuple[float, float]:
    q = -odds / (-odds + 100.0) if odds < 0 else 100.0 / (odds + 100.0)
    b = 100.0 / (-odds) if odds < 0 else odds / 100.0
    return float(q), float(b)


def shin_devig_two_way(over_odds: float, under_odds: float) -> Tuple[float, float, float]:
    q1, _ = american_to_q_b(over_odds)
    q2, _ = american_to_q_b(under_odds)
    S = q1 + q2
    hold = S - 1.0
    if hold <= 1e-6:
        return q1 / S, q2 / S, hold
    def _shin_sum(z: float) -> float:
        p1 = (np.sqrt(z * z + 4.0 * (1.0 - z) * (q1 * q1) / S) - z) / (2.0 * (1.0 - z))
        p2 = (np.sqrt(z * z + 4.0 * (1.0 - z) * (q2 * q2) / S) - z) / (2.0 * (1.0 - z))
        return (p1 + p2) - 1.0
    z_star = brentq(_shin_sum, 1e-9, 1.0 - 1e-9)
    p1 = (np.sqrt(z_star * z_star + 4.0 * (1.0 - z_star) * (q1 * q1) / S) - z_star) / (2.0 * (1.0 - z_star))
    return float(p1), float(1.0 - p1), float(hold)


def aggregate_sharp_and_best_books(book_odds: pd.DataFrame, sharp_books: List[str]) -> pd.DataFrame:
    dev = book_odds.apply(lambda r: pd.Series(shin_devig_two_way(r["over_odds"], r["under_odds"])), axis=1)
    dev.columns = ["book_fair_over", "book_fair_under", "book_hold"]
    tmp = pd.concat([book_odds.reset_index(drop=True), dev], axis=1)
    sharp_mask = tmp["book"].isin(sharp_books)
    sharp_src = tmp[sharp_mask] if sharp_mask.any() else tmp
    sharp_cons = sharp_src.groupby(["game_id", "player_id", "line"], as_index=False).agg(
        sharp_fair_over=("book_fair_over", "median"),
        sharp_fair_under=("book_fair_under", "median"),
    )
    idx_o = tmp.groupby(["game_id", "player_id", "line"])["over_odds"].idxmax()
    idx_u = tmp.groupby(["game_id", "player_id", "line"])["under_odds"].idxmax()
    best_o = tmp.loc[idx_o, ["game_id", "player_id", "line", "over_odds", "book"]].rename(columns={"book": "best_over_book"})
    best_u = tmp.loc[idx_u, ["game_id", "player_id", "line", "under_odds", "book"]].rename(columns={"book": "best_under_book"})
    out = best_o.merge(best_u, on=["game_id", "player_id", "line"], how="inner").merge(sharp_cons, on=["game_id", "player_id", "line"], how="left")
    out["synthetic_hold"] = out.apply(lambda r: american_to_q_b(r["over_odds"])[0] + american_to_q_b(r["under_odds"])[0] - 1.0, axis=1)
    return out


class ConcaveLogitMetaCalibrator:
    def __init__(self, l2_reg: float = 25.0):
        self.l2_reg = l2_reg
        self.weights = np.array([0.0, 0.45, 0.25, 0.08])

    @staticmethod
    def _build_meta_X(p_sim: np.ndarray, p_sharp: np.ndarray, lineup_shock: np.ndarray, is_defense: np.ndarray) -> Tuple[np.ndarray, np.ndarray]:
        l_sim = logit(np.clip(p_sim, 0.01, 0.99))
        l_mkt = logit(np.clip(p_sharp, 0.01, 0.99))
        delta = l_sim - l_mkt
        damped = np.sign(delta) * np.log1p(np.abs(delta))
        return l_mkt, np.column_stack([np.ones_like(delta), damped, damped * lineup_shock, damped * is_defense])

    def fit(self, y_over: np.ndarray, p_sim: np.ndarray, p_sharp: np.ndarray, lineup_shock: np.ndarray, is_defense: np.ndarray) -> "ConcaveLogitMetaCalibrator":
        l_mkt, X = self._build_meta_X(p_sim, p_sharp, lineup_shock, is_defense)
        def loss_and_grad(w: np.ndarray):
            p = expit(l_mkt + X @ w)
            eps = 1e-12
            nll = -np.mean(y_over * np.log(p + eps) + (1.0 - y_over) * np.log(1.0 - p + eps))
            reg = 0.5 * self.l2_reg * float(np.sum(w ** 2)) / len(y_over)
            grad = (X.T @ (p - y_over)) / len(y_over) + (self.l2_reg / len(y_over)) * w
            return nll + reg, grad
        bounds = [(-0.20, 0.20), (0.0, 0.90), (0.0, 0.50), (0.0, 0.35)]
        self.weights = minimize(loss_and_grad, x0=self.weights, jac=True, bounds=bounds, method="L-BFGS-B").x
        return self

    def predict(self, p_sim: np.ndarray, p_sharp: np.ndarray, lineup_shock: np.ndarray, is_defense: np.ndarray) -> np.ndarray:
        l_mkt, X = self._build_meta_X(p_sim, p_sharp, lineup_shock, is_defense)
        return expit(l_mkt + X @ self.weights)


def optimize_correlated_quarter_kelly(
    candidates: pd.DataFrame,
    sim_counts: Dict[int, np.ndarray],
    cfg: IceEdgeV3Config,
    seed: int = 99,
) -> pd.DataFrame:
    if candidates.empty:
        return candidates.copy()
    rng = np.random.default_rng(seed)
    M, K = cfg.n_sims, len(candidates)
    R = np.zeros((M, K), dtype=float)
    for j, (_, row) in enumerate(candidates.iterrows()):
        y_m = sim_counts[row["slate_idx"]].astype(float)
        jitter = y_m + rng.uniform(-0.45, 0.45, size=M)
        ranks = (np.argsort(np.argsort(jitter)) + 0.5) / M
        p_win, p_push, b_mult = float(row["cal_p_win"]), float(row["p_push"]), float(row["b_mult"])
        if row["side"] == "OVER":
            win_mask = ranks >= (1.0 - p_win)
            push_mask = (ranks >= (1.0 - p_win - p_push)) & (~win_mask)
        else:
            win_mask = ranks <= p_win
            push_mask = (ranks <= (p_win + p_push)) & (~win_mask)
        R[:, j] = np.where(win_mask, b_mult, np.where(push_mask, 0.0, -1.0))

    kappa = cfg.kelly_fraction
    max_f = cfg.max_bet_dollars / cfg.bankroll_baseline
    day_f = cfg.daily_cap_dollars / cfg.bankroll_baseline

    def neg_log_growth_and_grad(f: np.ndarray):
        wealth = 1.0 + (R @ f) / kappa
        if np.any(wealth <= 1e-6):
            return 1e9, np.zeros_like(f)
        return -float(np.mean(np.log(wealth))), -(R.T @ (1.0 / wealth)) / (M * kappa)

    res = minimize(
        neg_log_growth_and_grad,
        x0=np.full(K, min(0.005, day_f / max(K, 1))),
        jac=True, method="SLSQP", bounds=[(0.0, max_f)] * K,
        constraints=[{"type": "ineq", "fun": lambda f: day_f - float(np.sum(f)), "jac": lambda f: -np.ones(K)}],
        options={"ftol": 1e-9, "maxiter": 300},
    )
    f_opt = np.clip(res.x, 0.0, max_f)
    out = candidates.copy()
    out["kelly_frac"] = f_opt
    out["stake_usd"] = np.round((f_opt * cfg.bankroll_baseline) / cfg.round_stake_to) * cfg.round_stake_to
    return out[out["stake_usd"] >= cfg.round_stake_to].sort_values("stake_usd", ascending=False)


def run_v3_daily_slate(
    slate_features: pd.DataFrame,
    multi_book_odds: pd.DataFrame,
    rate_engine: StateRateEngine,
    meta_cal: ConcaveLogitMetaCalibrator,
    cfg: IceEdgeV3Config,
    sharp_books: Optional[List[str]] = None,
) -> Tuple[pd.DataFrame, pd.DataFrame]:
    if sharp_books is None:
        sharp_books = ["pinnacle", "circa", "fanduel"]
    rated = rate_engine.predict_rates(slate_features).reset_index(drop=True)
    rated["slate_idx"] = rated.index
    simmed, sim_counts = simulate_slate_hierarchical(rated, cfg)
    mkt = aggregate_sharp_and_best_books(multi_book_odds, sharp_books)
    df = simmed.merge(mkt, on=["game_id", "player_id"], how="inner").copy()
    if df.empty:
        return pd.DataFrame(), pd.DataFrame()

    p_over_sim, p_push = [], []
    for _, r in df.iterrows():
        y_m = sim_counts[int(r["slate_idx"])]
        line = float(r["line"])
        p_over_sim.append(float(np.mean(y_m > line)))
        p_push.append(float(np.mean(np.isclose(y_m, line))) if np.isclose(line, round(line)) else 0.0)
    df["p_over_sim"] = np.asarray(p_over_sim)
    df["p_push"] = np.asarray(p_push)

    non_push = 1.0 - df["p_push"].values
    p_over_cond_sim = np.clip(df["p_over_sim"].values / np.clip(non_push, 1e-6, 1.0), 0.01, 0.99)
    cal_over_cond = meta_cal.predict(p_over_cond_sim, df["sharp_fair_over"].values, df["lineup_shock_flag"].values, df["is_defense"].values)
    df["cal_p_over"] = cal_over_cond * non_push
    df["cal_p_under"] = (1.0 - cal_over_cond) * non_push

    b_o = np.array([american_to_q_b(o)[1] for o in df["over_odds"]])
    b_u = np.array([american_to_q_b(u)[1] for u in df["under_odds"]])
    ev_o = df["cal_p_over"].values * b_o - df["cal_p_under"].values
    ev_u = df["cal_p_under"].values * b_u - df["cal_p_over"].values

    pick_o = ev_o >= ev_u
    df["side"] = np.where(pick_o, "OVER", "UNDER")
    df["best_book"] = np.where(pick_o, df["best_over_book"], df["best_under_book"])
    df["bet_odds"] = np.where(pick_o, df["over_odds"], df["under_odds"])
    df["b_mult"] = np.where(pick_o, b_o, b_u)
    df["cal_p_win"] = np.where(pick_o, df["cal_p_over"], df["cal_p_under"])
    df["cal_ev"] = np.where(pick_o, ev_o, ev_u)

    status = np.full(len(df), "QUALIFIED", dtype=object)
    status = np.where(df["exp_toi_ev"] < cfg.min_exp_ev_toi, "PASS_LOW_EV_TOI", status)
    status = np.where(df["synthetic_hold"] > cfg.max_two_way_hold, "PASS_HIGH_HOLD", status)
    status = np.where((df["bet_odds"] < cfg.min_american_odds) | (df["bet_odds"] > cfg.max_american_odds), "PASS_EXTREME_ODDS", status)
    status = np.where(df["cal_ev"] < cfg.min_ev_floor, "PASS_BELOW_EV_FLOOR", status)
    df["status"] = status

    cands = (
        df[df["status"] == "QUALIFIED"]
        .sort_values("cal_ev", ascending=False)
        .drop_duplicates(subset=["game_id", "player_id"], keep="first")
        .reset_index(drop=True)
    )
    portfolio = optimize_correlated_quarter_kelly(cands, sim_counts, cfg)
    passed = df[~df["player_id"].isin(portfolio["player_id"])].copy()
