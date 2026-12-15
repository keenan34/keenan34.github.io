import { useEffect, useState } from "react";
import { DATA_URL, LEAGUES, dateLabel, lastName, pct } from "./data.js";
import ShareChart from "./ShareChart.jsx";
import PoolSplit from "./PoolSplit.jsx";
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

  if (error) return <main className="bd"><p className="bd-note">The data didn't load. Refresh to try again.</p></main>;
  if (!data) return <main className="bd" aria-busy="true" />;

  const lg = data.leagues[league];
  const team = lg.teams.find((t) => t.id === data.depaul);
  const ours = lg.players.filter((p) => p.team_id === data.depaul).sort((a, b) => b.share - a.share);
  const top3 = ours.slice(0, 3);
  const top3Share = top3.reduce((s, p) => s + p.share, 0);
  const topQuarter = ours.filter((p) => p.pct != null && p.pct >= 75).length;
  const who = LEAGUES[league].toLowerCase();

  return (
    <main className="bd">
      <header className="bd-head">
        <p className="bd-kicker">DePaul basketball · {data.season} · as of {dateLabel(data.asOf)}</p>
        <h1>Who produces DePaul's wins</h1>
        <p className="bd-lede">
          DePaul can't outspend the Big East, so it has to out-find it. This page reads every
          Big East box score from this season to show where DePaul's production actually comes
          from, how it stacks up against the conference, and who is breaking out.
        </p>
        <div className="bd-toggle" role="group" aria-label="Team">
          {Object.entries(LEAGUES).map(([k, label]) => (
            <button key={k} type="button" aria-pressed={league === k} onClick={() => choose(k)}>
              {label}
            </button>
          ))}
        </div>
      </header>

      <section className="bd-tiles" aria-label="Summary">
        <div className="bd-tile">
          <span>Record</span>
          <strong>{team.wins}–{team.losses}</strong>
        </div>
        <div className="bd-tile">
          <span>Top 3 players' share of production</span>
          <strong>{pct(top3Share, 0)}</strong>
          <small>{top3.map((p) => lastName(p.name)).join(", ")}</small>
        </div>
        <div className="bd-tile">
          <span>Players in the Big East's top quarter</span>
          <strong>{topQuarter}</strong>
          <small>by production per 40 minutes</small>
        </div>
      </section>

      <section className="bd-sec">
        <h2><span>1</span>Where the production comes from</h2>
        <p className="bd-sub">
          Each player's share of the {who} team's total box-score production this season. The gray
          tick is their share of minutes: a bar that runs past its tick means the player produces
          more than their playing time would suggest.
        </p>
        <ShareChart players={ours} team={team} selected={selected} onSelect={setSelected} />
      </section>

      <section className="bd-sec">
        <h2><span>2</span>What a split would look like</h2>
        <p className="bd-sub">
          The same roster, split three ways. Leave the amount blank to see percentages, or type
          any pool size to see it in dollars.
        </p>
        <PoolSplit players={ours} />
      </section>

      <section className="bd-sec">
        <h2><span>3</span>DePaul against the Big East</h2>
        <p className="bd-sub">
          All {lg.players.filter((p) => p.rotation).length} Big East {who} players with at least {data.minNow} minutes.
          Higher means more production per minute on the floor; further right means a bigger role.
        </p>
        <Landscape players={lg.players} depaulId={data.depaul} labelIds={top3.map((p) => p.id)} />
        <h3>Big East percentile, production per 40</h3>
        <PercentileStrip players={ours} />
      </section>

      <section className="bd-sec">
        <h2><span>4</span>Who is breaking out</h2>
        <p className="bd-sub">
          Change in production per 40 from {data.prevSeason} to {data.season}, for players with
          real minutes in both seasons. A big jump is good news, and it's also the list other
          programs will be reading before the portal opens.
        </p>
        <DePaulChanges players={ours} />
        <h3>Biggest jumps in the Big East</h3>
        <BigEastBreakouts players={lg.players} depaulId={data.depaul} />
      </section>

      <section className="bd-sec bd-next">
        <h2><span>5</span>What this could become with DePaul's own data</h2>
        <div className="bd-cards">
          <article>
            <h3>Production per dollar</h3>
            <p>Join this to the revenue-share figures already in Teamworks, and every allocation gets a production-per-dollar read, by sport, under the cap.</p>
          </article>
          <article>
            <h3>On the court and off it</h3>
            <p>JABA already measures each athlete's audience. Put that beside on-court contribution and you can see who is undervalued on both, and who brands should hear about first.</p>
          </article>
          <article>
            <h3>A portal board</h3>
            <p>The same pipeline runs on every Division I player: rank transfer targets by how their production should carry over to the Big East, before the window opens. I built that kind of model for baseball in <a href="/will-it-translate/">Will It Translate</a>.</p>
          </article>
        </div>
      </section>

      <section className="bd-sec bd-method">
        <h2>How the numbers work</h2>
        <ul>
          <li><strong>Production</strong> is Hollinger's Game Score over season totals: points, plus credit for made shots, rebounds, assists, steals and blocks, minus missed shots, turnovers and fouls.</li>
          <li><strong>Share of production</strong> is a player's total divided by the team's (negative totals count as zero). <strong>Wins produced</strong> is that share times the team's wins.</li>
          <li><strong>Percentiles</strong> compare production per 40 minutes among Big East players with {data.minNow}+ minutes. <strong>Breakouts</strong> need {data.minPrev}+ minutes last season too.</li>
          <li>Box scores undercount defense, and it's early in the season, so small samples move fast. Current rosters only; source: ESPN public box scores, refreshed {dateLabel(data.asOf)}.</li>
        </ul>
      </section>

      <footer className="bd-foot">
        <p>Independent analysis by <a href="https://www.keenanjajeh.com/">Keenan Jajeh</a> (DePaul CS '24) from public box scores. Not affiliated with or endorsed by DePaul Athletics.</p>
        <p><a href="mailto:kjajeh@depaul.edu">kjajeh@depaul.edu</a> · (847) 651-0471</p>
      </footer>
    </main>
  );
}
