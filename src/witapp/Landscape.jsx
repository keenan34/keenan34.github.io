import { useState } from "react";
import { motion } from "framer-motion";
import useWidth from "./useWidth.js";
import { C, MED, P10, P90, linear, pct } from "./data.js";

// Every projected Triple-A hitter on two skills at once. The chosen team is blue, the rest of
// Triple-A is the gray field behind it; the dashed lines are the MLB averages.
export default function Landscape({ hitters, teamIds, teams, xm, ym, xDomain, yDomain, onSelect }) {
  const [box, width] = useWidth();
  const [hover, setHover] = useState(null);
  const narrow = width < 560;
  const L = narrow ? 44 : 54, R = 14, T = 16, B = 46;
  const height = Math.round(Math.min(620, Math.max(340, width * (narrow ? 0.95 : 0.62))));
  const x = linear(xDomain, [L, width - R]);
  const y = linear(yDomain, [height - B, T]);
  const team = hitters.filter((h) => teamIds.has(h.id));
  const rest = hitters.filter((h) => !teamIds.has(h.id));
  const hovered = hitters.find((h) => h.id === hover);
  const inside = (h) => {
    const a = h.m[xm.key][MED], b = h.m[ym.key][MED];
    return a >= xDomain[0] && a <= xDomain[1] && b >= yDomain[0] && b <= yDomain[1];
  };

  return (
    <div ref={box} className="relative w-full">
      <svg width={width} height={height} role="img" className="block select-none"
        aria-label={`Projected 2027 MLB ${xm.label.toLowerCase()} against ${ym.label.toLowerCase()} for every Triple-A hitter, with the selected team highlighted.`}>
        {x.ticks(narrow ? 4 : 6).map((t) => (
          <g key={`x${t}`}>
            <line x1={x(t)} x2={x(t)} y1={T} y2={height - B} stroke={C.edge} />
            <text x={x(t)} y={height - B + 16} fill={C.mist} fontSize="12" textAnchor="middle">{pct(t, 0)}</text>
          </g>
        ))}
        {y.ticks(5).map((t) => (
          <g key={`y${t}`}>
            <line x1={L} x2={width - R} y1={y(t)} y2={y(t)} stroke={C.edge} />
            <text x={L - 8} y={y(t) + 4} fill={C.mist} fontSize="12" textAnchor="end">{pct(t, 0)}</text>
          </g>
        ))}
        <line x1={x(xm.leagueMLB)} x2={x(xm.leagueMLB)} y1={T} y2={height - B} stroke={C.ink} strokeOpacity={0.6} strokeDasharray="5 4" />
        <line x1={L} x2={width - R} y1={y(ym.leagueMLB)} y2={y(ym.leagueMLB)} stroke={C.ink} strokeOpacity={0.6} strokeDasharray="5 4" />
        <text x={width - R} y={height - 8} fill={C.ink} fontSize="12" textAnchor="end">
          {xm.label} {xm.higherIsBetter ? "→ better" : "← better"}
        </text>
        <text x={L} y={height - 8} fill={C.mist} fontSize="12">MLB averages dashed</text>
        <text transform={`translate(13 ${(T + height - B) / 2}) rotate(-90)`} fill={C.ink} fontSize="12" textAnchor="middle">
          {ym.label} {ym.higherIsBetter ? "→ better" : "← better"}
        </text>
        {/* Name the corner where a hitter is better than MLB average on both skills. */}
        <text x={xm.higherIsBetter ? width - R - 6 : L + 8} y={ym.higherIsBetter ? T + 16 : height - B - 10}
          textAnchor={xm.higherIsBetter ? "end" : "start"} fill={C.ink} fillOpacity={0.75} fontSize="12" fontWeight="600">
          Better than MLB average on both
        </text>

        {rest.filter(inside).map((h) => (
          <motion.circle key={h.id} r={2.6} fill={C.mist} fillOpacity={0.38} initial={false}
            animate={{ cx: x(h.m[xm.key][MED]), cy: y(h.m[ym.key][MED]) }} transition={{ duration: 0.6 }}
            onMouseEnter={() => setHover(h.id)} onMouseLeave={() => setHover(null)} onClick={() => onSelect(h)}
            className="cursor-pointer" />
        ))}
        {team.filter(inside).map((h, i) => (
          <motion.circle key={h.id} r={hover === h.id ? 7.5 : 5.5} fill={C.mlb} stroke={C.night} strokeWidth={2}
            initial={{ cx: x(h.m[xm.key][MED]), cy: y(h.m[ym.key][MED]), opacity: 0, scale: 0.4 }}
            animate={{ cx: x(h.m[xm.key][MED]), cy: y(h.m[ym.key][MED]), opacity: 1, scale: 1 }}
            transition={{ type: "spring", stiffness: 200, damping: 24, delay: Math.min(i * 0.02, 0.4) }}
            tabIndex={0} role="button" aria-label={`${h.name}: ${xm.label} ${pct(h.m[xm.key][MED])}, ${ym.label} ${pct(h.m[ym.key][MED])}. Open profile.`}
            onMouseEnter={() => setHover(h.id)} onMouseLeave={() => setHover(null)}
            onFocus={() => setHover(h.id)} onBlur={() => setHover(null)}
            onClick={() => onSelect(h)}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(h); } }}
            className="cursor-pointer outline-none wit-dot" />
        ))}
      </svg>
      {hovered && (() => {
        const px = x(hovered.m[xm.key][MED]), py = y(hovered.m[ym.key][MED]);
        const w = 236, left = px + 14 + w > width ? Math.max(4, px - w - 14) : px + 14;
        const a = hovered.m[xm.key], b = hovered.m[ym.key];
        return (
          <div className="wit-tip pointer-events-none absolute z-10" style={{ left, top: Math.max(0, py - 30), width: w }}>
            <p className="font-semibold text-ink">{hovered.name}</p>
            <p className="text-[13px] text-mist">{teams.find((t) => t.abbr === hovered.primary)?.name ?? hovered.primary}</p>
            <p className="mt-1 text-[13px] text-ink">{xm.label} {pct(a[MED])} <span className="text-mist">({pct(a[P10])}–{pct(a[P90])})</span></p>
            <p className="text-[13px] text-ink">{ym.label} {pct(b[MED])} <span className="text-mist">({pct(b[P10])}–{pct(b[P90])})</span></p>
          </div>
        );
      })()}
    </div>
  );
}
