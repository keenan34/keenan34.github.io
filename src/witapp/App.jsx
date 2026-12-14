import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { ArrowDown, ArrowUp } from "lucide-react";
import Explainer from "./Explainer.jsx";
import JumpChart from "./JumpChart.jsx";
import Landscape from "./Landscape.jsx";
import PlayerPanel from "./PlayerPanel.jsx";
import Proof from "./Proof.jsx";
import ReportCard from "./ReportCard.jsx";
import { diamond } from "./JumpChart.jsx";
import TeamTable from "./TeamTable.jsx";
import {
  AAA, C, DATA_URL, MED, SKILLS, TRIALS, density, fold, metricDomains, quantile, readHash, writeHash,
} from "./data.js";

const DEFAULT_TEAM = "CLT";
// The walkthrough features this hitter when his team is showing: Charlotte opens on Sam
// Antonacci, a short Triple-A stint and then a full season with the White Sox.
const FEATURED = { CLT: "Sam Antonacci" };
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
    const metrics = data.metrics.map((m) => ({ ...m, trials: SKILLS[m.key].trials }));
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

  if (error) return <Shell><p className="text-mist">Couldn't load the forecasts ({error}). The raw file is <a className="underline" href="/will-it-translate/prereg_2027_all/aaa_2027.csv">here</a>.</p></Shell>;
  if (!model) return <Shell><p className="text-mist">Loading 565 hitters…</p></Shell>;

  const t = model.teams.find((x) => x.abbr === teamCode);
  const rows = data.hitters
    .filter((h) => h.teams.some(([abbr]) => abbr === teamCode))
    .sort((a, b) => (a.m[metric.key][MED] - b.m[metric.key][MED]) * (metric.higherIsBetter ? -1 : 1));
  const teamIds = new Set(rows.map((h) => h.id));
  const best = rows[0];
  const example = pickExample(rows, metric.key, FEATURED[teamCode]);
  const skill = SKILLS[metric.key];
  const link = "text-ink underline decoration-mist underline-offset-4 hover:decoration-ink";

  return (
    <Shell>
      <header className="max-w-3xl">
        <nav className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-mist">
          <a className="hover:text-ink" href="https://www.keenanjajeh.com/">← keenanjajeh.com</a>
          <a className="hover:text-ink" href="/will-it-translate/">The write-up</a>
          <a className="hover:text-ink" href="https://github.com/keenan34/will-it-translate">Code on GitHub</a>
        </nav>
        <motion.h1 className="mt-5 text-4xl font-extrabold tracking-tight text-ink sm:text-6xl"
          initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
          Will it translate?
        </motion.h1>
        <motion.p className="mt-3 text-xl text-ink sm:text-2xl"
          initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.15 }}>
          Triple-A is one step below the major leagues.{" "}
          <span className="text-mist">How will its hitters do in MLB next year?</span>
        </motion.p>
      </header>

      {example && (
        <motion.div className="mt-8 max-w-3xl" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}>
          <Explainer h={example} metric={metric} />
        </motion.div>
      )}

      <section className="mt-10 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" aria-label="Choose a team or hitter">
        <label className="block">
          <span className="text-sm text-mist">Pick a team</span>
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
        <AnimatePresence mode="wait">
          <motion.p key={metric.key} className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-ink"
            initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 8 }} transition={{ duration: 0.2 }}>
            <span>{skill.what}</span>
            <span className="inline-flex items-center gap-1 rounded-[var(--radius-ui)] border border-edge px-2 py-0.5 text-sm text-mist">
              {metric.higherIsBetter ? <ArrowUp size={14} aria-hidden="true" /> : <ArrowDown size={14} aria-hidden="true" />}
              {metric.higherIsBetter ? "Higher is better" : "Lower is better"}
            </span>
          </motion.p>
        </AnimatePresence>

        <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <AnimatePresence mode="wait">
              <motion.h2 key={teamCode} className="text-3xl font-bold text-ink"
                initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}>
                {t.name}
              </motion.h2>
            </AnimatePresence>
            <p className="mt-1 text-mist">{t.org_name} farm team · {rows.length} hitters</p>
            {best && (
              <p className="mt-2 text-ink">
                Best forecast:{" "}
                <button type="button" className="font-semibold underline decoration-mist underline-offset-4 hover:decoration-ink"
                  onClick={() => setOpen(best.id)}>{best.name}</button>
                <span className="text-mist">, {pctr(best.m[metric.key][MED])}</span>
              </p>
            )}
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

        {view !== "table" && <Legend view={view} metric={metric} team={t.name} />}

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
                Compare with
                <select value={ym.key} onChange={(e) => setYKey(e.target.value)}
                  className="rounded-[var(--radius-ui)] border border-edge bg-surface px-2 py-1 text-ink">
                  {model.metrics.filter((m) => m.key !== metric.key).map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
                </select>
              </label>
              <Landscape hitters={data.hitters} teamIds={teamIds} teams={model.teams} xm={metric} ym={ym}
                xDomain={model.medianDomains[metric.key]} yDomain={model.medianDomains[ym.key]}
                onSelect={(h) => setOpen(h.id)} />
            </>
          )}
        </div>
        <p className="mt-3 text-sm text-mist">Tap any hitter to see all six skills.</p>
      </section>

      <ReportCard metric={metric} org={t.org} orgName={t.org_name} />

      <Proof metrics={model.metrics} sha={data.meta.forecast_sha256} />

      <footer className="mt-12 max-w-3xl text-sm text-mist">
        <p>
          A forecast is a hitter's skill level in MLB, not a guaranteed stat line, and it doesn't say who gets called up.
          Covers hitters with 100+ Triple-A plate appearances in 2026. The <a className={link} href="/will-it-translate/">write-up</a>{" "}
          explains how it works. Data: Baseball Savant, MLB Stats API. Built by{" "}
          <a className={link} href="https://www.keenanjajeh.com/">Keenan Jajeh</a>.
        </p>
      </footer>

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

// The walkthrough's example: the team's hitter whose Triple-A-to-MLB jump is easiest to see
// (a solid sample and the biggest move), so the animation has room to show each piece.
function pickExample(rows, key, featured) {
  const star = rows.find((h) => h.name === featured && h.m[key][AAA] != null && h.m[key][TRIALS] > 0);
  if (star) return star;
  // Prefer someone who never reached MLB: his row is the pure Triple-A-to-MLB story.
  const solid = rows.filter((h) => !h.mlb && h.m[key][AAA] != null && h.m[key][TRIALS] >= 150);
  const pool = solid.length ? solid : rows;
  let best = null, gap = -1;
  for (const h of pool) {
    const v = h.m[key];
    const g = v[AAA] == null ? 0 : Math.abs(v[MED] - v[AAA]);
    if (g > gap) { gap = g; best = h; }
  }
  return best;
}

function Shell({ children }) {
  return (
    <MotionConfig reducedMotion="user">
      <div className="wit">
        <main className="mx-auto w-full max-w-6xl px-4 pt-6 pb-16 sm:px-8 sm:pt-10">{children}</main>
      </div>
    </MotionConfig>
  );
}

function Legend({ view, metric, team }) {
  const item = "inline-flex items-center gap-2";
  if (view === "field") {
    return (
      <p className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-mist">
        <span className={item}><svg width="14" height="14" aria-hidden="true"><circle cx="7" cy="7" r="5" fill={C.mlb} /></svg>{team}</span>
        <span className={item}><svg width="14" height="14" aria-hidden="true"><circle cx="7" cy="7" r="3" fill={C.mist} fillOpacity="0.5" /></svg>Everyone else in Triple-A</span>
        <span className={item}><svg width="24" height="14" aria-hidden="true"><line x1="1" x2="23" y1="7" y2="7" stroke={C.ink} strokeOpacity="0.7" strokeDasharray="4 3" /></svg>MLB average</span>
      </p>
    );
  }
  return (
    <p className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-mist">
      <span className={item}><svg width="14" height="14" aria-hidden="true"><circle cx="7" cy="7" r="4.5" fill={C.night} stroke={C.aaa} strokeWidth="2" /></svg>2026 in Triple-A</span>
      <span className={item}><svg width="14" height="14" aria-hidden="true"><circle cx="7" cy="7" r="5" fill={C.mlb} /></svg>2027 MLB forecast</span>
      <span className={item}><svg width="30" height="14" aria-hidden="true"><rect x="1" y="2" width="28" height="10" rx="5" fill={C.mlb} fillOpacity="0.3" /></svg>Likely range</span>
      <span className={item}><svg width="14" height="14" aria-hidden="true"><path d={diamond(7, 7, 6)} fill={C.ink} /></svg>2026 in MLB, if called up</span>
      <span className="text-ink">Best at the top</span>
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
          placeholder="Type a name" autoComplete="off" role="combobox"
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
