import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { X } from "lucide-react";
import useWidth from "./useWidth.js";
import { SMALL, diamond, mlbRate } from "./JumpChart.jsx";
import { AAA, C, MED, MIN_TRIPLE_A_PA, P10, P90, TRIALS, betterThan, linear, pct } from "./data.js";

// A hitter's six skills, each drawn over the spread of every projected Triple-A hitter
// (the gray hill), so "29% strikeout rate" reads as good, bad or ordinary at a glance.
export default function PlayerPanel({ h, metrics, teams, ctx, onClose }) {
  const panel = useRef();
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const before = document.activeElement;
    panel.current?.focus();
    const onKey = (e) => { if (e.key === "Escape") close.current(); };
    addEventListener("keydown", onKey);
    return () => { removeEventListener("keydown", onKey); before?.focus?.(); };
  }, []);
  const team = (abbr) => teams.find((t) => t.abbr === abbr);
  const main = team(h.primary);

  return (
    <>
      <motion.div className="fixed inset-0 z-30 bg-black/50" onClick={onClose}
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
      <motion.aside ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`${h.name}, projected 2027 MLB skills`}
        className="fixed inset-x-0 bottom-0 z-40 flex max-h-[88%] flex-col rounded-t-[var(--radius-ui)] border border-edge bg-surface shadow-2xl shadow-black/60 outline-none sm:inset-x-auto sm:top-4 sm:right-4 sm:bottom-4 sm:max-h-none sm:w-[460px] sm:rounded-[var(--radius-ui)]"
        initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}
        transition={{ type: "spring", stiffness: 320, damping: 32 }}>
        <header className="flex items-start justify-between gap-4 border-b border-edge px-5 pt-5 pb-4">
          <div>
            <h2 className="text-xl font-bold text-ink">{h.name}</h2>
            <p className="mt-1 text-sm text-mist">
              {main?.name} ({main?.org}){h.age ? ` · age ${Math.floor(h.age)} in 2026` : ""} · {h.pa} Triple-A PA
            </p>
            {h.pa < MIN_TRIPLE_A_PA && (
              <p className="mt-2 text-sm text-ink">
                Small sample. With only {h.pa} Triple-A plate appearances, these rates can swing sharply. Team charts require {MIN_TRIPLE_A_PA} or more.
              </p>
            )}
            {h.teams.length > 1 && (
              <p className="mt-0.5 text-sm text-mist">
                Also {h.teams.filter(([t]) => t !== h.primary).map(([t, pa]) => `${team(t)?.name} (${pa} PA)`).join(", ")}
              </p>
            )}
          </div>
          <button type="button" onClick={onClose} aria-label="Close profile"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-[var(--radius-ui)] border border-edge text-mist transition hover:text-ink">
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        <div className="overflow-y-auto px-5 pt-3 pb-5">
          <p className="text-sm text-mist">
            His 2027 MLB forecast for each skill. Gray hill: {ctx.n} hitters with {MIN_TRIPLE_A_PA}+ Triple-A PA. Dashed line: MLB average.{h.mlb ? ` White diamond: his real 2026 MLB number (${h.mlb.pa} plate appearances).` : ""}
          </p>
          {metrics.map((m, i) => (
            <SkillStrip key={m.key} h={h} m={m} ctx={ctx} delay={0.05 * i} />
          ))}
        </div>
      </motion.aside>
    </>
  );
}

function SkillStrip({ h, m, ctx, delay }) {
  const [box, width] = useWidth(400);
  const v = h.m[m.key];
  const { hill, domain, medians } = ctx.metrics[m.key];
  const x = linear(domain, [4, width - 4]);
  const cx = (val) => Math.max(4, Math.min(width - 4, x(val)));
  const H = 46, base = 34;
  const peak = Math.max(...hill.map(([, y]) => y));
  const area = `M${cx(hill[0][0])},${base} ` + hill.map(([px, py]) => `L${cx(px)},${base - (py / peak) * 26}`).join(" ")
    + ` L${cx(hill[hill.length - 1][0])},${base} Z`;
  const share = betterThan(medians, v[MED], m.higherIsBetter);
  const hasAAA = v[AAA] != null && v[TRIALS] > 0;
  const mlb = mlbRate(h, m.key);

  return (
    <section className="border-b border-edge py-3.5 last:border-b-0">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-semibold text-ink">
          {m.label} <span className="text-xs font-normal text-mist">{m.higherIsBetter ? "↑ better" : "↓ better"}</span>
        </h3>
        <p className="text-lg font-bold text-ink tabular-nums">{pct(v[MED])}</p>
      </div>
      <div ref={box} className="mt-1">
        <svg width={width} height={H} role="img" className="block"
          aria-label={`${m.label}: projected ${pct(v[MED])}, 80% range ${pct(v[P10])} to ${pct(v[P90])}; MLB average ${pct(m.leagueMLB)}.`}>
          <path d={area} fill={C.mist} fillOpacity={0.16} />
          <line x1={cx(m.leagueMLB)} x2={cx(m.leagueMLB)} y1={4} y2={base + 8} stroke={C.ink} strokeOpacity={0.6} strokeDasharray="4 3" />
          <motion.rect y={base - 5} height={10} rx={5} fill={C.mlb} fillOpacity={0.32}
            initial={{ x: cx(v[MED]), width: 0 }} animate={{ x: cx(v[P10]), width: Math.max(cx(v[P90]) - cx(v[P10]), 1) }}
            transition={{ duration: 0.5, delay: 0.15 + delay }} />
          {hasAAA && <circle cx={cx(v[AAA])} cy={base} r={4.5} fill={C.night} stroke={C.aaa} strokeWidth={2}
            strokeOpacity={v[TRIALS] < SMALL ? 0.45 : 1} strokeDasharray={v[TRIALS] < SMALL ? "2 2" : undefined} />}
          {mlb && (
            <motion.path d={diamond(cx(mlb.rate), base, 6)} fill={C.ink} stroke={C.surface} strokeWidth={1.5}
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 + delay }} />
          )}
          <motion.circle cy={base} r={5.5} fill={C.mlb} stroke={C.surface} strokeWidth={2}
            initial={{ cx: hasAAA ? cx(v[AAA]) : cx(v[MED]) }} animate={{ cx: cx(v[MED]) }}
            transition={{ type: "spring", stiffness: 200, damping: 26, delay: 0.15 + delay }} />
        </svg>
      </div>
      <p className="mt-1 text-[13px] text-mist">
        Likely range {pct(v[P10])}–{pct(v[P90])} · better than{" "}
        <span className="text-ink">{Math.round(100 * share)}%</span> of Triple-A hitters
      </p>
      <p className="text-[13px] text-mist">
        2026 Triple-A: {hasAAA ? `${pct(v[AAA])} in ${v[TRIALS]} ${m.trials}` : "no tracked data"}
        {hasAAA && v[TRIALS] < SMALL ? " (a small sample)" : ""}
        {mlb ? ` · 2026 MLB: ${pct(mlb.rate)} in ${mlb.trials}` : ""}
      </p>
    </section>
  );
}
