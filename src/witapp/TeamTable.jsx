import { useState } from "react";
import { MED, P10, P90, pct } from "./data.js";

// Every number for the team, sortable. Also the accessible version of the charts.
export default function TeamTable({ rows, metrics, teamAbbr, onSelect }) {
  const [sort, setSort] = useState({ key: "pa", dir: -1 });
  const teamPa = (h) => h.teams.find(([t]) => t === teamAbbr)?.[1] ?? h.pa;
  const value = (h, key) => (key === "name" ? h.name : key === "pa" ? teamPa(h) : key === "age" ? h.age : h.m[key][MED]);
  const sorted = [...rows].sort((a, b) => {
    const va = value(a, sort.key), vb = value(b, sort.key);
    return (typeof va === "string" ? va.localeCompare(vb) : va - vb) * sort.dir;
  });
  const head = (key, label, cls = "") => (
    <th scope="col" className={`px-2 py-2 font-semibold ${cls}`}
      aria-sort={sort.key === key ? (sort.dir > 0 ? "ascending" : "descending") : "none"}>
      <button type="button" className="hover:text-ink"
        onClick={() => setSort((s) => ({ key, dir: s.key === key ? -s.dir : key === "name" ? 1 : -1 }))}>
        {label}{sort.key === key ? (sort.dir > 0 ? " ↑" : " ↓") : ""}
      </button>
    </th>
  );
  return (
    <div className="overflow-x-auto rounded-[var(--radius-ui)] border border-edge">
      <table className="w-full min-w-[760px] border-collapse text-left text-sm">
        <caption className="sr-only">Projected 2027 MLB rates with 80% ranges, one row per hitter</caption>
        <thead className="border-b border-edge text-mist">
          <tr>
            {head("name", "Hitter", "sticky left-0 bg-night")}
            {head("age", "Age")}
            {head("pa", "PA")}
            {metrics.map((m) => head(m.key, m.label))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((h) => (
            <tr key={h.id} className="border-b border-edge/60 last:border-b-0 hover:bg-surface">
              <th scope="row" className="sticky left-0 bg-night px-2 py-2 font-semibold text-ink">
                <button type="button" className="text-left underline decoration-edge underline-offset-4 hover:decoration-ink" onClick={() => onSelect(h)}>
                  {h.name}
                </button>
              </th>
              <td className="px-2 py-2 text-mist tabular-nums">{h.age ? Math.floor(h.age) : "–"}</td>
              <td className="px-2 py-2 text-mist tabular-nums">{teamPa(h)}</td>
              {metrics.map((m) => {
                const v = h.m[m.key];
                return (
                  <td key={m.key} className="px-2 py-2 tabular-nums">
                    <span className="text-ink">{pct(v[MED])}</span>
                    <span className="block text-xs text-mist">{pct(v[P10])}–{pct(v[P90])}</span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
