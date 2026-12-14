import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import useWidth from "./useWidth.js";
import { AAA, C, MED, P10, P90, TRIALS, linear, pct, pts } from "./data.js";

const ROW = 40;
const TOP = 44;
const BOTTOM = 30;
const spring = { type: "spring", stiffness: 210, damping: 30 };
// What an already-called-up hitter actually did in MLB in 2026 on this skill, if anything.
export function mlbRate(h, key) {
  const v = h.mlb?.m[key];
  return v && v[0] > 0 && v[1] != null ? { trials: v[0], rate: v[1] } : null;
}

// A diamond marks a real MLB result everywhere on the page.
export const diamond = (x, y, r) => `M${x} ${y - r} L${x + r} ${y} L${x} ${y + r} L${x - r} ${y} Z`;

// Below this many trials the 2026 Triple-A rate is mostly noise: its dot is drawn faded and dashed.
export const SMALL = 50;

// One row per hitter: his 2026 Triple-A rate (hollow orange), a connector, and his 2027 MLB
// projection (blue) inside its 80% range. New rows slide from the Triple-A rate to the
// projection, so the translation itself is what you watch; switching skills re-sorts in place.
export default function JumpChart({ rows, metric, domain, teamAbbr, onSelect, selectedId }) {
  const [box, width] = useWidth();
  const [hover, setHover] = useState(null);
  const narrow = width < 560;
  // Phones stack each row: the full name and details on top, the dots underneath across
  // the whole width, so no name is ever cut off. Wider screens keep names in a column.
  const nameW = narrow ? 0 : 196;
  const rowH = narrow ? 54 : ROW, dotY = narrow ? 38 : ROW / 2;
  const right = narrow ? 10 : 20;
  const x0 = nameW + 8, x1 = width - right;
  const x = linear(domain, [x0, x1]);
  const clampX = (v) => Math.max(x0, Math.min(x1, x(v)));
  const height = TOP + rows.length * rowH + BOTTOM;
  const ticks = x.ticks(narrow ? 4 : 6);
  const mlbAvg = x(metric.leagueMLB), aaaAvg = x(metric.leagueAAA);
  const maxChars = Math.floor((nameW - 10) / (narrow ? 7.3 : 7.4));
  const short = (s) => (s.length > maxChars ? `${s.slice(0, maxChars - 1)}…` : s);
  const hovered = rows.find((r) => r.id === hover);

  return (
    <div ref={box} className="relative w-full">
      <svg width={width} height={height} role="img" className="block select-none"
        aria-label={`${metric.label}: 2026 Triple-A rate and projected 2027 MLB rate with 80% range for ${rows.length} hitters. The table view lists every number.`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={TOP - 6} y2={height - BOTTOM + 4} stroke={C.edge} />
            <text x={x(t)} y={height - 10} fill={C.mist} fontSize="12" textAnchor="middle">{pct(t, 0)}</text>
          </g>
        ))}
        <RefLine x={aaaAvg} other={mlbAvg} y={14} top={TOP} bottom={height - BOTTOM} color={C.aaa} dash="2 4"
          label={`Triple-A average ${pct(metric.leagueAAA)}`} width={width} />
        <RefLine x={mlbAvg} other={aaaAvg} y={30} top={TOP} bottom={height - BOTTOM} color={C.ink} dash="5 4"
          label={`MLB average ${pct(metric.leagueMLB)}`} width={width} />

        <AnimatePresence initial={true}>
          {rows.map((h, i) => {
            const v = h.m[metric.key];
            const y = TOP + i * rowH;
            const hasAAA = v[AAA] != null && v[TRIALS] > 0;
            const ax = hasAAA ? clampX(v[AAA]) : clampX(v[MED]);
            const mx = clampX(v[MED]), lo = clampX(v[P10]), hi = clampX(v[P90]);
            const active = hover === h.id || selectedId === h.id;
            const teamPa = h.teams.find(([t]) => t === teamAbbr)?.[1] ?? h.pa;
            const mlb = mlbRate(h, metric.key);
            return (
              <motion.g key={`${teamAbbr}-${h.id}`} initial={{ opacity: 0, y }} animate={{ opacity: 1, y }}
                exit={{ opacity: 0, transition: { duration: 0.15 } }} transition={{ ...spring, delay: Math.min(i * 0.025, 0.6) }}>
                <rect x={0} y={1} width={width} height={rowH - 2} rx={6} fill={active ? C.surface : "transparent"} />
                {narrow ? (
                  <text x={8} y={17} fontSize="14">
                    <tspan fill={C.ink}>{h.name}</tspan>
                    <tspan fill={C.mist} fontSize="12" dx="8">{teamPa} PA{h.mlb ? ` · ${h.mlb.pa} MLB` : ""}</tspan>
                  </text>
                ) : (
                  <>
                    <text x={nameW - 6} y={17} fill={C.ink} fontSize="14" textAnchor="end">{short(h.name)}</text>
                    <text x={nameW - 6} y={31} fill={C.mist} fontSize="12" textAnchor="end">
                      {`${h.age ? `Age ${Math.floor(h.age)} · ` : ""}${h.mlb ? `${teamPa} PA · ${h.mlb.pa} in MLB` : `${teamPa} plate appearances`}`}
                    </text>
                  </>
                )}
                <motion.rect y={dotY - 5} height={10} rx={5} fill={C.mlb} fillOpacity={0.3}
                  initial={{ x: ax, width: 0 }} animate={{ x: lo, width: Math.max(hi - lo, 1) }}
                  transition={{ ...spring, delay: 0.25 + Math.min(i * 0.025, 0.6) }} />
                {hasAAA && (
                  <motion.line y1={dotY} y2={dotY} stroke={C.mist} strokeOpacity={0.55} strokeWidth={1.5}
                    initial={{ x1: ax, x2: ax }} animate={{ x1: ax, x2: mx }}
                    transition={{ ...spring, delay: 0.25 + Math.min(i * 0.025, 0.6) }} />
                )}
                {hasAAA && (
                  <motion.circle cy={dotY} r={5} fill={C.night} stroke={C.aaa} strokeWidth={2}
                    strokeOpacity={v[TRIALS] < SMALL ? 0.45 : 1} strokeDasharray={v[TRIALS] < SMALL ? "2 2" : undefined}
                    initial={{ cx: ax }} animate={{ cx: ax }} transition={spring} />
                )}
                {mlb && (
                  <motion.g initial={{ x: clampX(mlb.rate), opacity: 0 }} animate={{ x: clampX(mlb.rate), opacity: 1 }}
                    transition={{ ...spring, delay: 0.5 + Math.min(i * 0.025, 0.6) }}>
                    <path d={diamond(0, dotY, 6)} fill={C.ink} stroke={C.night} strokeWidth={1.5} />
                  </motion.g>
                )}
                <motion.circle cy={dotY} r={5.5} fill={C.mlb} stroke={C.night} strokeWidth={2}
                  initial={{ cx: ax }} animate={{ cx: mx }}
                  transition={{ ...spring, delay: 0.25 + Math.min(i * 0.025, 0.6) }} />
                <rect x={0} y={0} width={width} height={rowH} fill="transparent" className="cursor-pointer outline-none wit-row"
                  tabIndex={0} role="button"
                  aria-label={`${h.name}: projected ${pct(v[MED])}, 80% range ${pct(v[P10])} to ${pct(v[P90])}; 2026 Triple-A ${hasAAA ? pct(v[AAA]) : "no data"}. Open profile.`}
                  onMouseEnter={() => setHover(h.id)} onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(h.id)} onBlur={() => setHover(null)}
                  onClick={() => onSelect(h)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(h); } }} />
              </motion.g>
            );
          })}
        </AnimatePresence>
      </svg>
      {hovered && (
        <Tooltip h={hovered} metric={metric} y={TOP + rows.indexOf(hovered) * rowH + (narrow ? 16 : 0)}
          x={clampX(hovered.m[metric.key][MED])} width={width} />
      )}
    </div>
  );
}

function RefLine({ x, other, y, top, bottom, color, dash, label, width }) {
  // Put the label on the side away from the other reference line so the two never collide.
  const right = x >= other;
  const anchor = right ? "start" : "end";
  const tx = right ? x + 6 : x - 6;
  const fits = right ? tx + label.length * 6 < width : tx - label.length * 6 > 0;
  return (
    <g>
      <line x1={x} x2={x} y1={y + 4} y2={bottom} stroke={color} strokeOpacity={0.7} strokeDasharray={dash} />
      <text x={fits ? tx : right ? x - 6 : x + 6} y={y} fill={color === C.ink ? C.ink : C.mist}
        fontSize="12" textAnchor={fits ? anchor : right ? "end" : "start"}>{label}</text>
    </g>
  );
}

export function Tooltip({ h, metric, x, y, width }) {
  const v = h.m[metric.key];
  const hasAAA = v[AAA] != null && v[TRIALS] > 0;
  const mlb = mlbRate(h, metric.key);
  const vsMlb = v[MED] - metric.leagueMLB;
  const better = metric.higherIsBetter ? vsMlb > 0 : vsMlb < 0;
  const w = 248;
  const left = x + 16 + w > width ? Math.max(4, x - w - 16) : x + 16;
  return (
    <div className="wit-tip pointer-events-none absolute z-10" style={{ left, top: y + 2, width: w }}>
      <p className="font-semibold text-ink">{h.name}</p>
      <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-[13px]">
        <dt className="text-mist">2027 forecast</dt>
        <dd className="text-ink">{pct(v[MED])} <span className="text-mist">({pct(v[P10])}–{pct(v[P90])})</span></dd>
        <dt className="text-mist">2026 Triple-A</dt>
        <dd className="text-ink">{hasAAA ? pct(v[AAA]) : "–"} <span className="text-mist">{hasAAA ? `in ${v[TRIALS]} ${metric.trials}` : ""}</span></dd>
        {mlb && (<>
          <dt className="text-mist">2026 in MLB</dt>
          <dd className="text-ink">{pct(mlb.rate)} <span className="text-mist">in {mlb.trials} {metric.trials}</span></dd>
        </>)}
        <dt className="text-mist">vs MLB average</dt>
        <dd className="text-ink">{pts(vsMlb)} <span className="text-mist">{Math.abs(vsMlb) < 0.005 ? "" : better ? "better" : "worse"}</span></dd>
      </dl>
      {h.mlb && h.mlb.pa >= 100 ? (
        <p className="mt-1.5 text-[12px] text-mist">Already in MLB: the forecast leans on his MLB time.</p>
      ) : hasAAA && v[TRIALS] < SMALL && (
        <p className="mt-1.5 text-[12px] text-mist">Small sample: the forecast leans on the league average and any MLB time he has.</p>
      )}
      <p className="mt-1.5 text-[12px] text-mist">Click for all six skills</p>
    </div>
  );
}
