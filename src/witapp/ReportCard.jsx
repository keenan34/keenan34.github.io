import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useInView } from "framer-motion";
import { Check, X } from "lucide-react";
import useWidth from "./useWidth.js";
import { C, linear, pct, quantile } from "./data.js";

const URL = "/will-it-translate/teams/report_card.json";
const N = 0, ACTUAL = 1, FORECAST = 2, LOW = 3, HIGH = 4, INSIDE = 5;
const MIN_TRIALS = 50;
const ROW = 36;

// Did the forecasts come true? The model's forecasts made before 2025 and 2026 (trained only
// on the two seasons before), next to what each hitter then did in MLB. These are the exact
// forecasts the published validation scored.
export default function ReportCard({ metric, org, orgName }) {
  const [card, setCard] = useState(null);
  const [season, setSeason] = useState(2026);
  const [scope, setScope] = useState("team");
  const ref = useRef(null);
  const seen = useInView(ref, { once: true, amount: 0.2 });
  const [box, width] = useWidth();

  useEffect(() => {
    if (!seen || card) return;
    fetch(URL).then((r) => r.json()).then(setCard).catch(() => setCard({ seasons: [] }));
  }, [seen, card]);

  const all = useMemo(() => {
    const s = card?.seasons.find((x) => x.season === season);
    if (!s) return [];
    return s.hitters.filter((h) => h.m[metric.key] && h.m[metric.key][N] >= MIN_TRIALS);
  }, [card, season, metric.key]);

  const domain = useMemo(() => {
    const vals = all.flatMap((h) => [h.m[metric.key][LOW], h.m[metric.key][HIGH], h.m[metric.key][ACTUAL]]).sort((a, b) => a - b);
    if (!vals.length) return [0, 1];
    const lo = quantile(vals, 0.01), hi = quantile(vals, 0.99), pad = (hi - lo) * 0.05;
    return [Math.max(0, lo - pad), Math.min(1, hi + pad)];
  }, [all, metric.key]);

  const teamRows = all.filter((h) => h.team === org);
  const rows = (scope === "team" ? teamRows : [...all].sort((a, b) => b.m[metric.key][N] - a.m[metric.key][N]).slice(0, 25))
    .sort((a, b) => a.m[metric.key][FORECAST] - b.m[metric.key][FORECAST]);
  const pool = scope === "team" ? teamRows : all;
  const hits = pool.filter((h) => h.m[metric.key][INSIDE]).length;

  const narrow = width < 560;
  // Phones stack each row (full name on top, marks below) so names are never cut off.
  const nameW = narrow ? 0 : 160;
  const rowH = narrow ? 50 : ROW;
  const unit = metric.trials === "plate appearances" ? "PA" : metric.trials.split(" ")[0];
  const x = linear(domain, [nameW + 8, width - 40]);
  const cx = (v) => Math.max(nameW + 8, Math.min(width - 40, x(v)));
  const key = `${season}-${scope}-${org}-${metric.key}`;

  return (
    <section ref={ref} className="wit-reveal mt-20 grid gap-8 lg:grid-cols-[minmax(0,19rem)_minmax(0,1fr)] lg:gap-12" aria-labelledby="report-card">
      <div className="lg:sticky lg:top-28 lg:self-start">
        <h2 id="report-card" className="wit-title text-[clamp(2rem,5vw,2.75rem)] text-ink">Report card</h2>
        <p className="mt-3 text-mist">
          Before each season, the model forecast every Triple-A hitter using only earlier seasons. Then they played.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Toggle value={season} onChange={setSeason} options={[[2026, "2026"], [2025, "2025"]]} label="Season" />
          <Toggle value={scope} onChange={setScope} options={[["team", orgName], ["all", "All of MLB"]]} label="Teams" />
        </div>
        {card && (
          <>
            <div className="mt-6 border-t border-edge pt-5">
              <AnimatePresence mode="wait">
                <motion.p key={key} className="wit-title wit-num text-6xl text-ink"
                  initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  {hits}<span className="text-3xl text-mist"> of {pool.length}</span>
                </motion.p>
              </AnimatePresence>
              <p className="mt-2 text-ink">
                landed inside their forecast range for {metric.label.toLowerCase()}.{" "}
                <span className="text-mist">A good 80% range catches about {Math.round(pool.length * 0.8)}.</span>
              </p>
            </div>
          </>
        )}
      </div>

      <div className="min-w-0">
        {/* Measured from the first render, so the chart is full width once the data arrives. */}
        <div ref={box} aria-hidden="true" />
        <p className="mb-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-mist">
          <span className="inline-flex items-center gap-2"><svg width="30" height="14" aria-hidden="true"><rect x="1" y="2" width="28" height="10" rx="5" fill={C.mlb} fillOpacity="0.3" /><circle cx="15" cy="7" r="3.5" fill={C.mlb} /></svg>Forecast before the season</span>
          <span className="inline-flex items-center gap-2"><svg width="14" height="14" aria-hidden="true"><path d="M7 1 L13 7 L7 13 L1 7 Z" fill={C.ink} /></svg>What really happened</span>
          <span>Ranges include one season's luck, so they're wider.</span>
        </p>
        {!card ? (
          <p className="text-mist">Loading…</p>
        ) : rows.length === 0 ? (
          <p className="text-mist">No {orgName} hitters with {MIN_TRIALS}+ {metric.trials} in this test. Try “All of MLB”.</p>
        ) : (
          <svg key={key} width={width} height={rows.length * rowH + 28} role="img" className="block"
            aria-label={`${hits} of ${pool.length} hitters landed inside their forecast range.`}>
            {x.ticks(narrow ? 4 : 6).map((t) => (
              <g key={t}>
                <line x1={x(t)} x2={x(t)} y1={0} y2={rows.length * rowH} stroke={C.edge} />
                <text x={x(t)} y={rows.length * rowH + 18} fill={C.mist} fontSize="12" textAnchor="middle">{pct(t, 0)}</text>
              </g>
            ))}
            {rows.map((h, i) => {
              const v = h.m[metric.key];
              const y = narrow ? i * rowH + 35 : i * ROW + ROW / 2;
              const delay = Math.min(i * 0.06, 1.2);
              return (
                <g key={h.id}>
                  {narrow ? (
                    <text x={4} y={y - 18} fontSize="14">
                      <tspan fill={C.ink}>{h.name}</tspan>
                      <tspan fill={C.mist} fontSize="12" dx="8">{v[N]} {unit}</tspan>
                    </text>
                  ) : (
                    <>
                      <text x={nameW - 6} y={y - 2} fill={C.ink} fontSize="14" textAnchor="end">{short(h.name, 24)}</text>
                      <text x={nameW - 6} y={y + 12} fill={C.mist} fontSize="12" textAnchor="end">{v[N]} {metric.trials}</text>
                    </>
                  )}
                  <motion.rect y={y - 5} height={10} rx={5} fill={C.mlb} fillOpacity={0.3}
                    initial={{ x: cx(v[FORECAST]), width: 0 }} animate={{ x: cx(v[LOW]), width: cx(v[HIGH]) - cx(v[LOW]) }}
                    transition={{ duration: 0.5, delay }} />
                  <motion.circle cy={y} r={3.5} fill={C.mlb} cx={cx(v[FORECAST])}
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay }} />
                  <motion.path d={`M${cx(v[ACTUAL])} ${y - 7} l7 7 l-7 7 l-7 -7 Z`} fill={C.ink} stroke={C.night} strokeWidth={1.5}
                    initial={{ opacity: 0, y: -24 }} animate={{ opacity: 1, y: 0 }}
                    transition={{ type: "spring", stiffness: 260, damping: 16, delay: delay + 0.45 }} />
                  <motion.g initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: delay + 0.8 }} style={{ transformOrigin: `${width - 20}px ${y}px` }}>
                    {v[INSIDE] ? (
                      <Check x={width - 30} y={y - 9} width={18} height={18} color={C.mlb} aria-hidden="true" />
                    ) : (
                      <X x={width - 30} y={y - 9} width={18} height={18} color={C.aaa} aria-hidden="true" />
                    )}
                  </motion.g>
                  <title>{`${h.name}: forecast ${pct(v[FORECAST])} (range ${pct(v[LOW])}–${pct(v[HIGH])}), actual ${pct(v[ACTUAL])} in ${v[N]} ${metric.trials}. ${v[INSIDE] ? "Inside" : "Outside"} the range.`}</title>
                </g>
              );
            })}
          </svg>
        )}
        {card && scope === "all" && <p className="mt-2 text-sm text-mist">Showing the 25 hitters with the most {metric.trials}; the count covers all {pool.length}.</p>}
      </div>
    </section>
  );
}

const short = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

function Toggle({ value, onChange, options, label }) {
  return (
    <div role="group" aria-label={label} className="flex rounded-[var(--radius-ui)] border border-edge p-0.5">
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}
          className={`rounded-[5px] px-3 py-1.5 text-sm transition ${value === v ? "bg-surface text-ink" : "text-mist hover:text-ink"}`}>
          {text}
        </button>
      ))}
    </div>
  );
}
