import { useMemo, useState } from "react";
import useWidth from "../witapp/useWidth.js";
import { int, lastName, num, ordinal, shortName, ticks } from "./data.js";

// Every Big East rotation player: minutes on x, production per 40 on y. DePaul in blue,
// the rest of the conference in gray. Hover (or tap) a dot, or search a name.
export default function Landscape({ players, depaulId, labelIds }) {
  const [ref, width] = useWidth(720);
  const [hover, setHover] = useState(null);
  const [pick, setPick] = useState(null);
  const [query, setQuery] = useState("");

  const pts = useMemo(() => players.filter((p) => p.rotation), [players]);
  const h = width < 560 ? 330 : 440;
  const m = { l: 36, r: 14, t: 12, b: 38 };

  const xMax = Math.max(...pts.map((p) => p.min));
  const yLo = Math.min(0, Math.floor(Math.min(...pts.map((p) => p.per40))));
  const yHi = Math.ceil(Math.max(...pts.map((p) => p.per40)));
  const xT = ticks(0, xMax, width < 560 ? 3 : 5);
  const yT = ticks(yLo, yHi, 5);
  const x = (v) => m.l + (v / xT.at(-1)) * (width - m.l - m.r);
  const y = (v) => m.t + (1 - (v - yT[0]) / (yT.at(-1) - yT[0])) * (h - m.t - m.b);

  const others = pts.filter((p) => p.team_id !== depaulId);
  const ours = pts.filter((p) => p.team_id === depaulId);
  const focus = hover ?? pts.find((p) => p.id === pick) ?? null;

  function nearest(e) {
    const box = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - box.left, my = e.clientY - box.top;
    let best = null, bestD = 22 * 22;
    for (const p of pts) {
      const d = (x(p.min) - mx) ** 2 + (y(p.per40) - my) ** 2;
      if (d < bestD) { best = p; bestD = d; }
    }
    return best;
  }

  const matches = query.trim().length < 2 ? [] : pts
    .filter((p) => `${p.name} ${p.team}`.toLowerCase().includes(query.trim().toLowerCase()))
    .slice(0, 6);

  return (
    <div className="bd-land">
      <div className="bd-land-tools">
        <div className="bd-legend" aria-hidden>
          <span><i className="bd-dot bd-dot--us" /> DePaul</span>
          <span><i className="bd-dot bd-dot--them" /> Rest of the Big East</span>
        </div>
        <div className="bd-search">
          <input
            type="search"
            placeholder="Find a Big East player"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Find a Big East player"
          />
          {matches.length > 0 && (
            <ul>
              {matches.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => { setPick(p.id); setQuery(""); }}>
                    {p.name} <span>{p.team}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="bd-plot" ref={ref}>
        <svg
          width={width}
          height={h}
          role="img"
          aria-label="Scatter of Big East players: minutes played against production per 40 minutes"
          onPointerMove={(e) => setHover(nearest(e))}
          onPointerLeave={() => setHover(null)}
          onClick={(e) => { const p = nearest(e); setPick(p?.id ?? null); }}
        >
          {yT.map((v) => (
            <g key={`y${v}`}>
              <line className="bd-grid" x1={m.l} x2={width - m.r} y1={y(v)} y2={y(v)} />
              <text className="bd-axis" x={m.l - 6} y={y(v)} dy="0.32em" textAnchor="end">{v}</text>
            </g>
          ))}
          {xT.map((v) => (
            <text key={`x${v}`} className="bd-axis" x={x(v)} y={h - m.b + 16} textAnchor="middle">{int(v)}</text>
          ))}
          <text className="bd-axis" x={width - m.r} y={h - 4} textAnchor="end">Minutes played this season</text>

          {others.map((p) => (
            <circle key={p.id} className="bd-pt bd-pt--them" cx={x(p.min)} cy={y(p.per40)} r={4} />
          ))}
          {ours.map((p) => (
            <circle key={p.id} className="bd-pt bd-pt--us" cx={x(p.min)} cy={y(p.per40)} r={5.5} />
          ))}
          {placeLabels(ours.filter((p) => labelIds.includes(p.id) && p.id !== focus?.id), x, y, width).map((l) => (
            <text key={`l${l.id}`} className="bd-pt-label" x={l.x} y={l.y} dy="0.32em" textAnchor={l.anchor}>
              {l.text}
            </text>
          ))}
          {focus && <circle className="bd-pt-focus" cx={x(focus.min)} cy={y(focus.per40)} r={9} />}
        </svg>
        <span className="bd-y-title">Production per 40 min</span>
        {focus && (
          <div
            className="bd-tip"
            style={{
              left: Math.min(Math.max(x(focus.min), 90), width - 90),
              top: y(focus.per40) - 14,
            }}
          >
            <strong>{focus.name}</strong>
            <span>{focus.team} · {focus.cls}</span>
            <span>{num(focus.per40)} per 40 · {int(focus.min)} min · {ordinal(focus.pct)} pct.</span>
          </div>
        )}
      </div>
    </div>
  );
}

// Direct labels for the named players, in priority order; a label that would overlap one
// already placed is dropped (the tooltip still names every dot). Labels near the right
// edge sit to the left of their dot.
function placeLabels(players, x, y, width) {
  const placed = [];
  for (const p of players) {
    const text = lastName(p.name);
    const w = text.length * 7.2;
    const flip = x(p.min) + 9 + w > width;
    const left = flip ? x(p.min) - 9 - w : x(p.min) + 9;
    const box = { left, right: left + w, top: y(p.per40) - 8, bottom: y(p.per40) + 8 };
    if (placed.some((b) => box.left < b.right && box.right > b.left && box.top < b.bottom && box.bottom > b.top)) continue;
    placed.push({ ...box, id: p.id, text, x: flip ? box.right : box.left, y: y(p.per40), anchor: flip ? "end" : "start" });
  }
  return placed;
}

// Each DePaul rotation player's per-40 production as a Big East percentile.
export function PercentileStrip({ players }) {
  const rows = players.filter((p) => p.rotation).sort((a, b) => b.pct - a.pct);
  return (
    <ul className="bd-strip">
      {rows.map((p) => (
        <li key={p.id}>
          <span className="bd-strip-name">
            <span className="full">{p.name}</span>
            <span className="short">{shortName(p.name)}</span>
          </span>
          <span className="bd-strip-track" aria-hidden>
            <i style={{ left: "25%" }} /><i style={{ left: "50%" }} /><i style={{ left: "75%" }} />
            <b style={{ left: `${p.pct}%` }} />
          </span>
          <span className="bd-strip-val">{ordinal(p.pct)}</span>
        </li>
      ))}
    </ul>
  );
}
