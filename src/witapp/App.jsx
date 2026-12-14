import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, MotionConfig } from "framer-motion";
import JumpChart from "./JumpChart.jsx";
import Landscape from "./Landscape.jsx";
import PlayerPanel from "./PlayerPanel.jsx";
import TeamTable from "./TeamTable.jsx";
import {
  C, DATA_URL, MED, density, fold, metricDomains, quantile, readHash, writeHash,
} from "./data.js";

const DEFAULT_TEAM = "CLT";
// What each skill's 2026 Triple-A rate is out of.
const TRIALS = {
  k_pct: "PA", bb_pct: "PA", chase: "pitches outside the zone", z_contact: "swings in the zone",
  hard_hit: "balls in play", barrel: "balls in play",
};
const VIEWS = [["chart", "Team chart"], ["table", "Table"], ["field", "All of Triple-A"]];

export default function App() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const start = useMemo(readHash, []);
  const [team, setTeam] = useState(start.team ?? DEFAULT_TEAM);
  const [metricKey, setMetricKey] = useState(start.metric ?? "k_pct");
  const [yKey, setYKey] = useState("hard_hit");
  const [view, setView] = useState("chart");
  const [open, setOpen] = useState(start.player);

  useEffect(() => {
    fetch(DATA_URL).then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
      .then(setData).catch((e) => setError(String(e)));
  }, []);

  const model = useMemo(() => {
    if (!data) return null;
    const metrics = data.metrics.map((m) => ({ ...m, trials: TRIALS[m.key] }));
    const domains = metricDomains(data);
    const ctx = { n: data.hitters.length, metrics: {} };
    const medianDomains = {};
    for (const m of metrics) {
      const medians = data.hitters.map((h) => h.m[m.key][MED]);
      const sorted = [...medians].sort((a, b) => a - b);
      const lo = quantile(sorted, 0.002), hi = quantile(sorted, 0.998), pad = (hi - lo) * 0.06;
      medianDomains[m.key] = [Math.max(0, lo - pad), hi + pad];
      ctx.metrics[m.key] = { medians, domain: domains[m.key], hill: density(medians, domains[m.key]) };
    }
    const teams = data.teams;
    const valid = new Set(teams.map((t) => t.abbr));
    return { metrics, domains, medianDomains, ctx, teams, valid, byId: new Map(data.hitters.map((h) => [h.id, h])) };
  }, [data]);

  const teamCode = model && !model.valid.has(team) ? DEFAULT_TEAM : team;
  const metric = model?.metrics.find((m) => m.key === metricKey) ?? model?.metrics[0];
  const ym = model?.metrics.find((m) => m.key === (yKey === metric?.key ? (metric.key === "k_pct" ? "hard_hit" : "k_pct") : yKey));
  const opened = open != null ? model?.byId.get(open) : null;

  useEffect(() => { if (model) writeHash({ team: teamCode, metric: metric.key, player: opened?.id }); }, [model, teamCode, metric, opened]);

  if (error) return <Shell><p className="text-mist">Couldn't load the projections ({error}). The raw file is <a className="underline" href="/will-it-translate/prereg_2027_all/aaa_2027.csv">here</a>.</p></Shell>;
  if (!model) return <Shell><p className="text-mist">Loading 565 hitters…</p></Shell>;

  const t = model.teams.find((x) => x.abbr === teamCode);
  const rows = data.hitters
    .filter((h) => h.teams.some(([abbr]) => abbr === teamCode))
    .sort((a, b) => (a.m[metric.key][MED] - b.m[metric.key][MED]) * (metric.higherIsBetter ? -1 : 1));
  const teamIds = new Set(rows.map((h) => h.id));
  const meds = rows.map((h) => h.m[metric.key][MED]);
  const best = rows[0];

  return (
    <Shell>
      <header className="max-w-3xl">
        <nav className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-mist">
          <a className="hover:text-ink" href="https://www.keenanjajeh.com/">← keenanjajeh.com</a>
          <a className="hover:text-ink" href="/will-it-translate/">The write-up</a>
          <a className="hover:text-ink" href="https://github.com/keenan34/will-it-translate">Code on GitHub</a>
        </nav>
        <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">Will it translate?</h1>
        <p className="mt-3 text-lg text-ink">
          Pick a Triple-A team. See how each of its 2026 hitters projects as a major leaguer in 2027, with an honest range around every number.
        </p>
        <p className="mt-2 text-mist">
          A Bayesian model trained on 5.6 million pitches, tested on the 2025 and 2026 call-ups, and locked in before the 2027 season.
        </p>
      </header>

      <section className="mt-8 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" aria-label="Choose a team or hitter">
        <label className="block">
          <span className="text-sm text-mist">Team</span>
          <select value={teamCode} onChange={(e) => { setTeam(e.target.value); setOpen(null); }}
            className="mt-1 w-full rounded-[var(--radius-ui)] border border-edge bg-surface px-3 py-2.5 text-ink">
            {model.teams.map((x) => (
              <option key={x.abbr} value={x.abbr}>{x.org_name}: {x.name}</option>
            ))}
          </select>
        </label>
        <Search hitters={data.hitters} teams={model.teams}
          onPick={(h) => { setTeam(h.primary); setOpen(h.id); }} />
      </section>

      <section className="mt-6">
        <div role="tablist" aria-label="Skill" className="flex flex-wrap gap-2">
          {model.metrics.map((m) => (
            <button key={m.key} type="button" role="tab" aria-selected={m.key === metric.key}
              onClick={() => setMetricKey(m.key)}
              className={`rounded-[var(--radius-ui)] border px-3 py-1.5 text-sm transition ${m.key === metric.key ? "border-ink bg-ink text-night" : "border-edge text-mist hover:border-mist hover:text-ink"}`}>
              {m.label}
            </button>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-ink">{t.name}</h2>
            <p className="mt-1 text-mist">
              {t.org_name} · {t.league === "IL" ? "International League" : "Pacific Coast League"} · {rows.length} hitters
            </p>
            <p className="mt-2 max-w-2xl text-ink">
              Projected 2027 MLB {metric.label.toLowerCase()} runs from {pctr(Math.min(...meds))} to {pctr(Math.max(...meds))} (MLB average {pctr(metric.leagueMLB)}).
              {best ? <> Best on this skill: <button type="button" className="underline decoration-mist underline-offset-4 hover:decoration-ink" onClick={() => setOpen(best.id)}>{best.name}</button>, {pctr(best.m[metric.key][MED])}.</> : null}
            </p>
          </div>
          <div role="group" aria-label="View" className="flex rounded-[var(--radius-ui)] border border-edge p-0.5">
            {VIEWS.map(([key, label]) => (
              <button key={key} type="button" aria-pressed={view === key} onClick={() => setView(key)}
                className={`rounded-[5px] px-3 py-1.5 text-sm transition ${view === key ? "bg-surface text-ink" : "text-mist hover:text-ink"}`}>
                {label}
              </button>
            ))}
          </div>
        </div>

        {view !== "table" && <Legend view={view} metric={metric} />}

        <div className="mt-4">
          {view === "chart" && (
            <JumpChart rows={rows} metric={metric} domain={model.domains[metric.key]} teamAbbr={teamCode}
              onSelect={(h) => setOpen(h.id)} selectedId={opened?.id} />
          )}
          {view === "table" && (
            <TeamTable rows={rows} metrics={model.metrics} teamAbbr={teamCode} onSelect={(h) => setOpen(h.id)} />
          )}
          {view === "field" && (
            <>
              <label className="mb-3 flex items-center gap-2 text-sm text-mist">
                Up the side
                <select value={ym.key} onChange={(e) => setYKey(e.target.value)}
                  className="rounded-[var(--radius-ui)] border border-edge bg-surface px-2 py-1 text-ink">
                  {model.metrics.filter((m) => m.key !== metric.key).map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
                </select>
              </label>
              <Landscape hitters={data.hitters} teamIds={teamIds} xm={metric} ym={ym}
                xDomain={model.medianDomains[metric.key]} yDomain={model.medianDomains[ym.key]}
                onSelect={(h) => setOpen(h.id)} />
            </>
          )}
        </div>
      </section>

      <section className="mt-12 grid max-w-3xl gap-6 text-mist">
        <div>
          <h2 className="text-lg font-semibold text-ink">How to read it</h2>
          <p className="mt-2">
            Each number is the hitter's underlying skill as an MLB hitter in 2027: an average park, the 2026 league. It is not a prediction of whether he gets called up, and one season's box score will bounce around it.
            The model moves every hitter by the typical Triple-A-to-MLB change and trusts small samples less, so a hot 120 plate appearances gets pulled toward average more than a steady 450.
          </p>
        </div>
        <div>
          <h2 className="text-lg font-semibold text-ink">Is it any good?</h2>
          <p className="mt-2">
            Trained on 2023–24 and 2024–25 and scored against what hitters actually did in the majors the following season, it beat a Marcel-style projection and a mixed model on all six skills, and 82% of results landed inside the 80% ranges.
            The <a className="text-ink underline decoration-mist underline-offset-4 hover:decoration-ink" href="/will-it-translate/">write-up</a> has the details and the limits.
          </p>
        </div>
        <div>
          <h2 className="text-lg font-semibold text-ink">Locked in before the season</h2>
          <p className="mt-2">
            Every number on this page was committed and tagged as{" "}
            <a className="text-ink underline decoration-mist underline-offset-4 hover:decoration-ink" href="https://github.com/keenan34/will-it-translate/tree/prereg-2027-all">prereg-2027-all</a>{" "}
            before the 2027 season. It will be scored after it, whichever way that goes. Download:{" "}
            <a className="text-ink underline decoration-mist underline-offset-4 hover:decoration-ink" href="/will-it-translate/prereg_2027_all/aaa_2027.csv">aaa_2027.csv</a> ·{" "}
            <a className="text-ink underline decoration-mist underline-offset-4 hover:decoration-ink" href="/will-it-translate/prereg_2027_all/manifest.json">manifest</a>
            <span className="mt-1 block break-all text-xs">sha256 {data.meta.forecast_sha256}</span>
          </p>
        </div>
        <p className="text-sm">
          Hitters with 100+ Triple-A plate appearances in 2026, listed on every team they batted 20+ times for. Walk rate leaves out intentional walks. Data: Baseball Savant and the MLB Stats API. Built by{" "}
          <a className="text-ink underline decoration-mist underline-offset-4 hover:decoration-ink" href="https://www.keenanjajeh.com/">Keenan Jajeh</a>.
        </p>
      </section>

      <AnimatePresence>
        {opened && (
          <PlayerPanel key={opened.id} h={opened} metrics={model.metrics} teams={model.teams} ctx={model.ctx}
            onClose={() => setOpen(null)} />
        )}
      </AnimatePresence>
    </Shell>
  );
}

const pctr = (x) => `${(100 * x).toFixed(1)}%`;

function Shell({ children }) {
  return (
    <MotionConfig reducedMotion="user">
      <div className="wit">
        <main className="mx-auto w-full max-w-6xl px-4 pt-6 pb-16 sm:px-8 sm:pt-10">{children}</main>
      </div>
    </MotionConfig>
  );
}

function Legend({ view, metric }) {
  const item = "inline-flex items-center gap-2";
  if (view === "field") {
    return (
      <p className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-mist">
        <span className={item}><svg width="14" height="14" aria-hidden="true"><circle cx="7" cy="7" r="5" fill={C.mlb} /></svg>This team, projected 2027 MLB</span>
        <span className={item}><svg width="14" height="14" aria-hidden="true"><circle cx="7" cy="7" r="3" fill={C.mist} fillOpacity="0.5" /></svg>Every other Triple-A hitter</span>
      </p>
    );
  }
  return (
    <p className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-mist">
      <span className={item}><svg width="14" height="14" aria-hidden="true"><circle cx="7" cy="7" r="4.5" fill={C.night} stroke={C.aaa} strokeWidth="2" /></svg>2026 Triple-A</span>
      <span className={item}><svg width="14" height="14" aria-hidden="true"><circle cx="7" cy="7" r="5" fill={C.mlb} /></svg>2027 MLB projection</span>
      <span className={item}><svg width="30" height="14" aria-hidden="true"><rect x="1" y="2" width="28" height="10" rx="5" fill={C.mlb} fillOpacity="0.3" /></svg>80% range</span>
      <span className="text-ink">{metric.higherIsBetter ? "Higher is better" : "Lower is better"}; best at the top</span>
    </p>
  );
}

function Search({ hitters, teams, onPick }) {
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const box = useRef();
  const name = (abbr) => teams.find((t) => t.abbr === abbr)?.name ?? abbr;
  const results = q.trim().length < 2 ? [] : hitters.filter((h) => fold(h.name).includes(fold(q.trim()))).slice(0, 8);
  const pick = (h) => { onPick(h); setQ(""); box.current?.blur(); };
  return (
    <div className="relative">
      <label className="block">
        <span className="text-sm text-mist">Or find a hitter</span>
        <input ref={box} value={q} onChange={(e) => { setQ(e.target.value); setActive(0); }} type="search"
          placeholder="Any of 565 Triple-A hitters" autoComplete="off" role="combobox"
          aria-expanded={results.length > 0} aria-controls="wit-results"
          aria-activedescendant={results.length ? `wit-r-${results[active]?.id}` : undefined}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { setActive((a) => Math.min(a + 1, results.length - 1)); e.preventDefault(); }
            if (e.key === "ArrowUp") { setActive((a) => Math.max(a - 1, 0)); e.preventDefault(); }
            if (e.key === "Enter" && results[active]) pick(results[active]);
            if (e.key === "Escape") setQ("");
          }}
          className="mt-1 w-full rounded-[var(--radius-ui)] border border-edge bg-surface px-3 py-2.5 text-ink placeholder:text-mist/70" />
      </label>
      {results.length > 0 && (
        <ul id="wit-results" role="listbox" className="absolute inset-x-0 z-20 mt-1 overflow-hidden rounded-[var(--radius-ui)] border border-edge bg-surface shadow-xl shadow-black/50">
          {results.map((h, i) => (
            <li key={h.id} id={`wit-r-${h.id}`} role="option" aria-selected={i === active}
              onMouseDown={(e) => { e.preventDefault(); pick(h); }} onMouseEnter={() => setActive(i)}
              className={`cursor-pointer px-3 py-2 ${i === active ? "bg-edge" : ""}`}>
              <span className="text-ink">{h.name}</span> <span className="text-sm text-mist">{name(h.primary)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
