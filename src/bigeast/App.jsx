import { useEffect, useState } from "react";
import { DATA_URL, LEAGUES, dateLabel, pct } from "./data.js";
import SplitBar from "./SplitBar.jsx";
import Landscape, { PercentileStrip } from "./Landscape.jsx";
import { BigEastBreakouts, DePaulChanges } from "./Breakouts.jsx";

// The league lives in the URL hash (#womens), so a link can open straight to either team.
function readLeague() {
  return location.hash.slice(1) in LEAGUES ? location.hash.slice(1) : "mens";
}

export default function App() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [league, setLeague] = useState(readLeague);
  const [selected, setSelected] = useState(null);
  const [raw, setRaw] = useState("");

  useEffect(() => {
    fetch(DATA_URL)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then(setData)
      .catch(() => setError(true));
  }, []);

  function choose(next) {
    setLeague(next);
    setSelected(null);
    history.replaceState(null, "", `#${next}`);
  }

  if (error) return <p className="bd-error">The data didn't load. Refresh the page to try again.</p>;
  if (!data) return <div className="bd-hero bd-hero--empty" aria-busy="true" />;

  const lg = data.leagues[league];
  const team = lg.teams.find((t) => t.id === data.depaul);
  const ours = lg.players.filter((p) => p.team_id === data.depaul).sort((a, b) => b.share - a.share);
  const top3Share = ours.slice(0, 3).reduce((s, p) => s + p.share, 0);
  const pool = Number(raw.replace(/[^0-9]/g, "")) || 0;
  const who = LEAGUES[league].toLowerCase();
  const rotation = lg.players.filter((p) => p.rotation).length;

  return (
    <>
      <header className="bd-hero">
        <div className="bd-wrap">
          <nav className="bd-top">
            <a href="https://www.keenanjajeh.com/">Keenan Jajeh</a>
            <div className="bd-toggle" role="group" aria-label="Team">
              {Object.entries(LEAGUES).map(([k, label]) => (
                <button key={k} type="button" aria-pressed={league === k} onClick={() => choose(k)}>
                  {label}
                </button>
              ))}
            </div>
          </nav>

          <p className="bd-kicker">
            DePaul {who} basketball <span className="num">{team.wins}–{team.losses}</span> · every box score through {dateLabel(data.asOf)}
          </p>
          <h1>Three players produce {pct(top3Share, 0)} of DePaul's {"box‑score"} production.</h1>
          <div className="bd-lede">
            <p>
              Each slice is one player's share of everything the team has put in the box score
              this season. The thin bar under it is the same players' share of minutes.
            </p>
            <label className="bd-pool">
              Split a pool of
              <span className="bd-pool-field">
                <span aria-hidden>$</span>
                <input
                  inputMode="numeric"
                  placeholder="any amount"
                  aria-label="Pool amount in dollars"
                  value={pool ? pool.toLocaleString("en-US") : ""}
                  onChange={(e) => setRaw(e.target.value)}
                />
              </span>
              the same way.
            </label>
          </div>

          <SplitBar key={league} players={ours} team={team} pool={pool} selected={selected} onSelect={setSelected} />
        </div>
      </header>

      <main>
        <section className="bd-sec">
          <div className="bd-wrap bd-sec-grid">
            <div className="bd-rail">
              <h2>Against the rest of the Big East</h2>
              <p>
                All {rotation} Big East {who} players with at least {data.minNow} minutes this season.
                Higher means more production for every minute on the floor; further right means a bigger role.
              </p>
            </div>
            <div className="bd-body">
              <Landscape players={lg.players} depaulId={data.depaul} labelIds={ours.slice(0, 3).map((p) => p.id)} />
              <h3>Where each DePaul player ranks in the conference</h3>
              <PercentileStrip players={ours} />
            </div>
          </div>
        </section>

        <section className="bd-sec">
          <div className="bd-wrap bd-sec-grid">
            <div className="bd-rail">
              <h2>Who is breaking out</h2>
              <p>
                Change in production per 40 minutes from {data.prevSeason} to {data.season}, for players
                with real minutes in both. A jump is good news, and it's the same list other programs
                will be reading before the portal opens.
              </p>
            </div>
            <div className="bd-body bd-split">
              <div>
                <h3>DePaul</h3>
                <DePaulChanges players={ours} />
              </div>
              <div>
                <h3>Biggest jumps in the conference</h3>
                <BigEastBreakouts players={lg.players} depaulId={data.depaul} />
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="bd-close">
        <div className="bd-wrap">
          <h2>What this becomes with DePaul's own data</h2>
          <div className="bd-ideas">
            <article>
              <h3>Production per dollar</h3>
              <p>Join this to the revenue-share figures already in Teamworks, and every allocation gets a production-per-dollar read, by sport, under the cap.</p>
            </article>
            <article>
              <h3>On the court and off it</h3>
              <p>JABA already measures each athlete's audience. Put that beside on-court contribution to see who is undervalued on both, and who brands should hear about first.</p>
            </article>
            <article>
              <h3>A portal board</h3>
              <p>The same pipeline runs on every Division I player: rank transfer targets by how their production should carry over to the Big East. I built that kind of model for baseball in <a href="/will-it-translate/">Will It Translate</a>.</p>
            </article>
          </div>

          <div className="bd-contact">
            <p>I'd like to build one of these with your team.</p>
            <p className="bd-contact-line">
              <a href="https://www.keenanjajeh.com/">Keenan Jajeh</a>
              <a href="mailto:kjajeh@depaul.edu">kjajeh@depaul.edu</a>
              <a href="tel:+18476510471" className="num">(847) 651-0471</a>
            </p>
          </div>

          <div className="bd-method">
            <h3>How the numbers work</h3>
            <p>
              Production is Hollinger's Game Score over season totals: points, plus credit for made shots, rebounds,
              assists, steals and blocks, minus missed shots, turnovers and fouls. A player's share is their total over
              the team's (negative totals count as zero); wins produced is that share times the team's wins. Percentiles
              compare production per 40 minutes among Big East players with {data.minNow}+ minutes; breakouts also need{" "}
              {data.minPrev}+ minutes last season. Box scores undercount defense and the season is young, so small samples
              move fast. Current rosters only, from ESPN's public box scores, refreshed {dateLabel(data.asOf)}.
              Independent analysis by a DePaul alum (CS '24); not affiliated with or endorsed by DePaul Athletics.
            </p>
          </div>
        </div>
      </footer>
    </>
  );
}
