"""Pull Big East men's and women's basketball box-score totals from ESPN's public API and
write the data for the /blue-demons-value/ page.

Every derived number is computed here (Game Score, contribution share, wins produced,
per-40 production, Big East percentiles, year-over-year change), so the page only formats.

    python tools/bigeast/fetch_bigeast.py
"""

import json
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

OUT = Path(__file__).resolve().parents[2] / "public" / "blue-demons-value" / "data.json"

SITE = "https://site.api.espn.com/apis/site/v2/sports/basketball/{league}-college-basketball"
STATS = "https://site.web.api.espn.com/apis/common/v3/sports/basketball/{league}-college-basketball/athletes/{id}/stats"

# ESPN team ids for the 11 Big East schools (both leagues use the same ids).
BIG_EAST = {
    "305": "DePaul", "2086": "Butler", "156": "Creighton", "46": "Georgetown",
    "269": "Marquette", "2507": "Providence", "2599": "St. John's", "2550": "Seton Hall",
    "41": "UConn", "222": "Villanova", "2752": "Xavier",
}
DEPAUL = "305"
NOW, PREV = "2026-27", "2025-26"

# A rotation player: enough minutes this season for per-40 numbers to mean something.
MIN_NOW = 100
MIN_PREV = 200


def get(url, tries=3):
    req = Request(url, headers={"User-Agent": "Mozilla/5.0"})
    for attempt in range(tries):
        try:
            with urlopen(req, timeout=30) as r:
                return json.load(r)
        except HTTPError as e:
            if e.code == 404:
                return None  # e.g. a walk-on with no stats page
            if attempt == tries - 1:
                raise
        except URLError:
            if attempt == tries - 1:
                raise
        time.sleep(1 + attempt)


def made_att(s):
    m, a = s.split("-")
    return int(m), int(a)


def season_lines(league, athlete_id):
    """{season: {team_id, team, min, gp, totals...}} for each season the player has stats."""
    d = get(STATS.format(league=league, id=athlete_id))
    if not d:
        return {}
    cats = {c["name"]: c for c in d.get("categories", [])}
    if "totals" not in cats or "averages" not in cats:
        return {}
    teams = {t["id"]: t.get("shortDisplayName") or t["displayName"] for t in (d.get("teams") or {}).values()}
    avg_labels, tot_labels = cats["averages"]["labels"], cats["totals"]["labels"]

    out = {}
    for avg, tot in zip(cats["averages"]["statistics"], cats["totals"]["statistics"]):
        season = tot["season"]["displayName"]
        if season not in (NOW, PREV) or avg["season"]["displayName"] != season:
            continue
        a = dict(zip(avg_labels, avg["stats"]))
        t = dict(zip(tot_labels, tot["stats"]))
        gp = int(a["GP"])
        fgm, fga = made_att(t["FG"])
        ftm, fta = made_att(t["FT"])
        tpm, _ = made_att(t["3PT"])
        line = {
            "team_id": tot.get("teamId"),
            "gp": gp,
            "min": round(float(a["MIN"]) * gp),
            "pts": int(t["PTS"]), "fgm": fgm, "fga": fga, "ftm": ftm, "fta": fta, "tpm": tpm,
            "orb": int(t["OR"]), "drb": int(t["DR"]), "ast": int(t["AST"]),
            "stl": int(t["STL"]), "blk": int(t["BLK"]), "pf": int(t["PF"]), "tov": int(t["TO"]),
        }
        # A player who switched teams mid-season gets one row per team; keep them summed.
        if season in out:
            prev = out[season]
            for k, v in line.items():
                if isinstance(v, int) and k != "gp":
                    prev[k] += v
            prev["gp"] += gp
        else:
            out[season] = line
        out[season]["team"] = teams.get(line["team_id"], "")
    return out


def game_score(s):
    """Hollinger Game Score over season totals."""
    return (s["pts"] + 0.4 * s["fgm"] - 0.7 * s["fga"] - 0.4 * (s["fta"] - s["ftm"])
            + 0.7 * s["orb"] + 0.3 * s["drb"] + s["stl"] + 0.7 * s["ast"] + 0.7 * s["blk"]
            - 0.4 * s["pf"] - s["tov"])


def per40(s):
    return game_score(s) / s["min"] * 40 if s["min"] else None


def percentile(values, v):
    """Share of values strictly below v, plus half the ties, as 0-100."""
    below = sum(1 for x in values if x < v)
    ties = sum(1 for x in values if x == v)
    return round(100 * (below + 0.5 * ties) / len(values))


def build_league(league):
    teams = {}
    for tid, short in BIG_EAST.items():
        t = get(f"{SITE.format(league=league)}/teams/{tid}")["team"]
        rec = (t.get("record", {}).get("items") or [{}])[0].get("summary", "0-0")
        w, l = (int(x) for x in rec.split("-")[:2])
        roster = get(f"{SITE.format(league=league)}/teams/{tid}/roster")["athletes"]
        teams[tid] = {"id": tid, "name": short, "wins": w, "losses": l, "roster": roster}

    jobs = [(tid, a) for tid, t in teams.items() for a in t["roster"]]
    with ThreadPoolExecutor(max_workers=8) as pool:
        lines = list(pool.map(lambda job: season_lines(league, job[1]["id"]), jobs))

    players = []
    for (tid, a), seasons in zip(jobs, lines):
        now = seasons.get(NOW)
        if not now or now["team_id"] != tid or now["min"] == 0:
            continue  # on the roster but hasn't played for this team this season
        prev = seasons.get(PREV)
        players.append({
            "id": a["id"],
            "name": a["displayName"],
            "team_id": tid,
            "team": teams[tid]["name"],
            "pos": (a.get("position") or {}).get("abbreviation", ""),
            "cls": (a.get("experience") or {}).get("displayValue", ""),
            "home": (a.get("birthPlace") or {}).get("displayText", ""),
            "gp": now["gp"],
            "min": now["min"],
            "pts": now["pts"],
            "gmsc": round(game_score(now), 1),
            "per40": round(per40(now), 2),
            "prev": None if not prev or prev["min"] == 0 else {
                "team": prev["team"],
                "team_id": prev["team_id"],
                "min": prev["min"],
                "per40": round(per40(prev), 2),
            },
        })

    # Contribution share and wins produced, within each team.
    for tid, t in teams.items():
        roster = [p for p in players if p["team_id"] == tid]
        total = sum(max(p["gmsc"], 0) for p in roster)
        mins = sum(p["min"] for p in roster)
        for p in roster:
            p["share"] = round(max(p["gmsc"], 0) / total, 4) if total else 0
            p["min_share"] = round(p["min"] / mins, 4) if mins else 0
            p["wins"] = round(p["share"] * t["wins"], 2)

    # Big East percentile of per-40 production, among rotation players.
    rotation = [p["per40"] for p in players if p["min"] >= MIN_NOW]
    for p in players:
        p["rotation"] = p["min"] >= MIN_NOW
        p["pct"] = percentile(rotation, p["per40"]) if p["rotation"] else None
        prev = p["prev"]
        p["delta"] = (round(p["per40"] - prev["per40"], 2)
                      if p["rotation"] and prev and prev["min"] >= MIN_PREV else None)

    return {
        "teams": [{k: t[k] for k in ("id", "name", "wins", "losses")} for t in teams.values()],
        "players": sorted(players, key=lambda p: (p["team"], -p["share"])),
    }


def main():
    data = {
        "asOf": date.today().isoformat(),
        "season": NOW,
        "prevSeason": PREV,
        "depaul": DEPAUL,
        "minNow": MIN_NOW,
        "minPrev": MIN_PREV,
        "leagues": {},
    }
    for league in ("mens", "womens"):
        data["leagues"][league] = build_league(league)
        n = len(data["leagues"][league]["players"])
        print(f"{league}: {n} players", file=sys.stderr)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")
    print(f"wrote {OUT} ({OUT.stat().st_size // 1024} KB)", file=sys.stderr)


if __name__ == "__main__":
    main()
