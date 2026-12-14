import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { ArrowDown, ArrowUp, Search as SearchIcon, X } from "lucide-react";
import Explainer from "./Explainer.jsx";
import JumpChart, { diamond } from "./JumpChart.jsx";
import Landscape from "./Landscape.jsx";
import PlayerPanel from "./PlayerPanel.jsx";
import Proof from "./Proof.jsx";
import ReportCard from "./ReportCard.jsx";
import TeamTable from "./TeamTable.jsx";
import { linkName, startTracking, track, watchSections } from "./track.js";
import {
  AAA, C, DATA_URL, MED, MIN_TRIPLE_A_PA, SKILLS, TRIALS, density, teamDomain, fold, metricDomains, quantile, readHash, writeHash,
} from "./data.js";

const DEFAULT_TEAM = "CLT";
// The walkthrough features this hitter when his team is showing: Charlotte opens on Sam
// Antonacci, a short Triple-A stint and then a full season with the White Sox.
const FEATURED = { CLT: "Sam Antonacci" };
const VIEWS = [["chart", "Team chart"], ["table", "Table"], ["field", "All of Triple-A"]];
const control = "rounded-[var(--radius-ui)] border border-edge bg-surface text-ink";
const link = "text-ink underline decoration-mist underline-offset-4 hover:decoration-ink";

// Swaps whole views (a new team, a new layout) inside a View Transition where the browser
// has one, so the page cross-fades instead of jumping. Elsewhere it's a plain state update.
function transition(update) {
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return update();
  document.startViewTransition(() => flushSync(update));
}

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
    const qualified = data.hitters.filter((h) => h.pa >= MIN_TRIPLE_A_PA);
    const domains = metricDomains({ ...data, hitters: qualified });
    const ctx = { n: qualified.length, metrics: {} };
    const medianDomains = {};
    for (const m of metrics) {
      const medians = qualified.map((h) => h.m[m.key][MED]);
      const sorted = [...medians].sort((a, b) => a - b);
      const lo = quantile(sorted, 0.002), hi = quantile(sorted, 0.998), pad = (hi - lo) * 0.06;
      medianDomains[m.key] = [Math.max(0, lo - pad), hi + pad];
      ctx.metrics[m.key] = { medians, domain: domains[m.key], hill: density(medians, domains[m.key]) };
    }
    const teams = data.teams;
    const valid = new Set(teams.map((t) => t.abbr));
    return { qualified, metrics, domains, medianDomains, ctx, teams, valid, byId: new Map(data.hitters.map((h) => [h.id, h])) };
  }, [data]);

  const teamCode = model && !model.valid.has(team) ? DEFAULT_TEAM : team;
  const metric = model?.metrics.find((m) => m.key === metricKey) ?? model?.metrics[0];
  const ym = model?.metrics.find((m) => m.key === (yKey === metric?.key ? (metric.key === "k_pct" ? "hard_hit" : "k_pct") : yKey));
  const opened = open != null ? model?.byId.get(open) : null;

  useEffect(() => { if (model) writeHash({ team: teamCode, metric: metric.key, player: opened?.id }); }, [model, teamCode, metric, opened]);

  // Analytics: one view per page load (with the team it opened on), then the sections people
  // reach and the links they follow. Interactions are logged where they happen.
  useEffect(() => {
    if (!model) return;
    startTracking("teams", teamCode);
    const root = document.querySelector(".wit");
    const stop = watchSections(root, ["team-name", "report-card", "proof"]);
    const onClick = (e) => {
      const a = e.target.closest?.("a[href]");
      if (a) track("outbound", linkName(a));
    };
    root?.addEventListener("click", onClick);
    return () => { stop(); root?.removeEventListener("click", onClick); };
    // Once, when the data first arrives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model]);

  if (error) return <Shell><p className="p-8 text-mist">Couldn't load the forecasts ({error}). The raw file is <a className="underline" href="/will-it-translate/prereg_2027_all/aaa_2027.csv">here</a>.</p></Shell>;
  if (!model) return <Shell><p className="p-8 text-mist">Loading 565 hitters…</p></Shell>;

  const t = model.teams.find((x) => x.abbr === teamCode);
  const rows = model.qualified
    .filter((h) => h.teams.some(([abbr]) => abbr === teamCode))
    .sort((a, b) => (a.m[metric.key][MED] - b.m[metric.key][MED]) * (metric.higherIsBetter ? -1 : 1));
  const teamIds = new Set(rows.map((h) => h.id));
  const best = rows[0];
  const example = pickExample(rows, metric.key, FEATURED[teamCode]);
  const skill = SKILLS[metric.key];
  const pickTeam = (code) => { track("team", code); transition(() => { setTeam(code); setOpen(null); }); };
  const openProfile = (h) => { track("profile", h.name); setOpen(h.id); };

  return (
    <Shell>
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-8">
        <nav className="flex items-center justify-between gap-4 py-5 text-sm text-mist">
          <a className="hover:text-ink" href="https://www.keenanjajeh.com/">← keenanjajeh.com</a>
          <span className="flex gap-4">
            <a className="hover:text-ink" href="/will-it-translate/">Write-up</a>
            <a className="hover:text-ink" href="https://github.com/keenan34/will-it-translate">Code</a>
          </span>
        </nav>

        <header className="grid items-center gap-6 pt-2 pb-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12 lg:pt-6 lg:pb-12">
          <div className="min-w-0">
            <motion.h1 className="wit-display text-[clamp(3.6rem,13vw,7.25rem)] text-ink"
              initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55 }}>
              Will it<br />translate?
            </motion.h1>
            <motion.p className="mt-5 max-w-md text-lg leading-snug text-ink sm:text-xl"
              initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.15 }}>
              Triple-A is one step below the major leagues.{" "}
              <span className="text-mist">Here's how every 2026 Triple-A hitter should hit in MLB next year.</span>
            </motion.p>
          </div>
          {example && (
            <motion.div className="min-w-0" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.3 }}>
              <Explainer h={example} metric={metric} />
            </motion.div>
          )}
        </header>
      </div>

      <Toolbar>
        <label className="min-w-0">
          <span className="sr-only">Team</span>
          <select value={teamCode} onChange={(e) => pickTeam(e.target.value)}
            className={`${control} w-full truncate px-3 py-2.5`}>
            {model.teams.map((x) => (
              <option key={x.abbr} value={x.abbr}>{x.org_name}: {x.name}</option>
            ))}
          </select>
        </label>
        <Search hitters={data.hitters} teams={model.teams}
          onPick={(h) => { track("search", h.name); transition(() => { setTeam(h.primary); setOpen(h.id); }); }} />
        <div role="tablist" aria-label="Skill" className="wit-skills">
          {model.metrics.map((m) => (
            <button key={m.key} type="button" role="tab" aria-selected={m.key === metric.key}
              onClick={() => { track("skill", m.key); setMetricKey(m.key); }}
              className={`rounded-[var(--radius-ui)] border px-3 py-2 text-sm transition ${m.key === metric.key ? "border-ink bg-ink font-semibold text-night" : "border-edge text-mist hover:border-mist hover:text-ink"}`}>
              {SKILLS[m.key].short}
            </button>
          ))}
        </div>
      </Toolbar>

      <main className="mx-auto w-full max-w-6xl px-4 sm:px-8">
        <section className="pt-8" aria-labelledby="team-name">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 id="team-name" className="wit-title wit-team-name text-[clamp(2.25rem,6vw,3.5rem)] text-ink">{t.name}</h2>
              <p className="mt-2 text-mist">{t.org_name} farm team · {rows.length} hitters with {MIN_TRIPLE_A_PA}+ Triple-A PA</p>
            </div>
            <div role="group" aria-label="View" className="grid grid-cols-3 rounded-[var(--radius-ui)] border border-edge p-0.5 sm:flex">
              {VIEWS.map(([key, label]) => (
                <button key={key} type="button" aria-pressed={view === key} onClick={() => { track("mode", key); transition(() => setView(key)); }}
                  className={`rounded-[5px] px-3 py-1.5 text-sm transition ${view === key ? "bg-surface font-semibold text-ink" : "text-mist hover:text-ink"}`}>
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 grid gap-3 border-y border-edge py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-8">
            <AnimatePresence mode="wait">
              <motion.p key={metric.key} className="flex flex-wrap items-center gap-x-3 gap-y-1.5"
                initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 8 }} transition={{ duration: 0.18 }}>
                <span className="font-semibold text-ink">{metric.label}.</span>
                <span className="text-ink">{skill.what}</span>
                <span className="inline-flex items-center gap-1 text-sm text-mist">
                  {metric.higherIsBetter ? <ArrowUp size={14} aria-hidden="true" /> : <ArrowDown size={14} aria-hidden="true" />}
                  {metric.higherIsBetter ? "Higher is better" : "Lower is better"}
                </span>
              </motion.p>
            </AnimatePresence>
            {best && (
              <p className="text-sm text-mist md:text-right">
                Best forecast{" "}
                <button type="button" className="ml-1 font-semibold text-ink underline decoration-mist underline-offset-4 hover:decoration-ink"
                  onClick={() => openProfile(best)}>{best.name}</button>
                <span className="wit-num ml-1.5 text-ink">{pctr(best.m[metric.key][MED])}</span>
              </p>
            )}
          </div>

          {view !== "table" && <Legend view={view} team={t.name} />}

          <div className="mt-3">
            {view === "chart" && (
              <JumpChart rows={rows} metric={metric} domain={teamDomain(rows, metric)} teamAbbr={teamCode}
                onSelect={openProfile} selectedId={opened?.id} />
            )}
            {view === "table" && (
              <div className="mt-3">
                <TeamTable rows={rows} metrics={model.metrics} teamAbbr={teamCode} onSelect={openProfile} />
              </div>
            )}
            {view === "field" && (
              <>
                <label className="mb-2 flex items-center gap-2 text-sm text-mist">
                  Compare with
                  <select value={ym.key} onChange={(e) => setYKey(e.target.value)} className={`${control} px-2 py-1`}>
                    {model.metrics.filter((m) => m.key !== metric.key).map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
                  </select>
                </label>
                <Landscape hitters={model.qualified} teamIds={teamIds} teams={model.teams} xm={metric} ym={ym}
                  xDomain={model.medianDomains[metric.key]} yDomain={model.medianDomains[ym.key]}
                  onSelect={openProfile} />
              </>
            )}
          </div>
          <p className="mt-3 text-sm text-mist">Tap any hitter to see all six skills.</p>
        </section>

        <ReportCard metric={metric} org={t.org} orgName={t.org_name} />

        <Proof metrics={model.metrics} sha={data.meta.forecast_sha256} />

        <footer className="wit-reveal mt-16 grid gap-6 border-t border-edge py-8 text-sm text-mist md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] md:gap-12">
          <p className="max-w-2xl">
            A forecast is a hitter's skill level in MLB, not a guaranteed stat line, and it doesn't say who gets called up.
            It covers hitters with 100+ Triple-A plate appearances in 2026. Data from Baseball Savant and the MLB Stats API.
          </p>
          <p className="flex flex-col gap-1.5 md:items-end">
            <a className={link} href="/will-it-translate/">How the model works</a>
            <a className={link} href="https://github.com/keenan34/will-it-translate">Code on GitHub</a>
            <a className={link} href="https://www.keenanjajeh.com/">Built by Keenan Jajeh</a>
          </p>
        </footer>
      </main>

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


// The walkthrough's example: the featured hitter if his team is showing, otherwise the team's
// hitter whose Triple-A-to-MLB jump is easiest to see (a solid sample and the biggest move).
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
      <div className="wit">{children}</div>
    </MotionConfig>
  );
}

// The team / skill / search bar sticks to the top while you read. A sentinel just above it
// tells an IntersectionObserver when it has stuck, and only then does it draw an edge.
function Toolbar({ children }) {
  const sentinel = useRef(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const root = sentinel.current?.closest(".wit");
    if (!root) return;
    const io = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting), { root, threshold: 0 });
    io.observe(sentinel.current);
    return () => io.disconnect();
  }, []);
  return (
    <>
      <div ref={sentinel} aria-hidden="true" className="h-px" />
      <div className="wit-bar" data-stuck={stuck}>
        <div className="wit-bar-grid mx-auto w-full max-w-6xl px-4 py-3 sm:px-8">{children}</div>
      </div>
    </>
  );
}

function Legend({ view, team }) {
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
      <span className={item}><svg width="14" height="14" aria-hidden="true"><circle cx="7" cy="7" r="4.5" fill={C.night} stroke={C.aaa} strokeWidth="2" /></svg>2026 Triple-A</span>
      <span className={item}><svg width="14" height="14" aria-hidden="true"><path d={diamond(7, 7, 6)} fill={C.ink} /></svg>2026 MLB, if called up</span>
      <span className={item}><svg width="14" height="14" aria-hidden="true"><circle cx="7" cy="7" r="5" fill={C.mlb} /></svg>2027 forecast</span>
      <span className={item}><svg width="30" height="14" aria-hidden="true"><rect x="1" y="2" width="28" height="10" rx="5" fill={C.mlb} fillOpacity="0.3" /></svg>Likely range</span>
      <span className="text-ink">Best at the top</span>
    </p>
  );
}

// Search across every hitter. On phones it folds into a button so the sticky bar stays short;
// opening it covers the bar's first row with a full-width field.
function Search({ hitters, teams, onPick }) {
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const box = useRef();
  const name = (abbr) => teams.find((t) => t.abbr === abbr)?.name ?? abbr;
  const results = q.trim().length < 2 ? [] : hitters.filter((h) => fold(h.name).includes(fold(q.trim()))).slice(0, 8);
  const pick = (h) => { onPick(h); setQ(""); setOpen(false); box.current?.blur(); };
  useEffect(() => { if (open) box.current?.focus(); }, [open]);
  return (
    <div className="relative sm:w-56 lg:w-auto">
      <button type="button" onClick={() => setOpen(true)} aria-label="Find a hitter"
        className={`${control} grid h-full min-h-[42px] w-[42px] place-items-center text-mist hover:text-ink sm:hidden`}>
        <SearchIcon size={18} aria-hidden="true" />
      </button>
      <div className={`${open ? "fixed inset-x-4 top-3 z-30 flex" : "hidden"} items-center gap-2 sm:static sm:flex`}>
        <label className="relative block min-w-0 flex-1">
          <span className="sr-only">Find a hitter</span>
          <SearchIcon size={16} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-mist" />
          <input ref={box} value={q} onChange={(e) => { setQ(e.target.value); setActive(0); }} type="search"
            placeholder="Find a hitter" autoComplete="off" role="combobox"
            aria-expanded={results.length > 0} aria-controls="wit-results"
            aria-activedescendant={results.length ? `wit-r-${results[active]?.id}` : undefined}
            onBlur={() => { if (!q) setOpen(false); }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { setActive((a) => Math.min(a + 1, results.length - 1)); e.preventDefault(); }
              if (e.key === "ArrowUp") { setActive((a) => Math.max(a - 1, 0)); e.preventDefault(); }
              if (e.key === "Enter" && results[active]) pick(results[active]);
              if (e.key === "Escape") { setQ(""); setOpen(false); }
            }}
            className={`${control} w-full py-2.5 pr-3 pl-9 placeholder:text-mist/80`} />
        </label>
        {open && (
          <button type="button" onClick={() => { setQ(""); setOpen(false); }} aria-label="Close search"
            className={`${control} grid h-[42px] w-[42px] shrink-0 place-items-center text-mist sm:hidden`}>
            <X size={18} aria-hidden="true" />
          </button>
        )}
      </div>
      {results.length > 0 && (
        <ul id="wit-results" role="listbox"
          className="fixed inset-x-4 top-16 z-30 overflow-hidden rounded-[var(--radius-ui)] border border-edge bg-surface shadow-xl shadow-black/50 sm:absolute sm:inset-x-0 sm:top-full sm:mt-1">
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
