import { int, num, ordinal, pct, shortName } from "./data.js";

// One row per DePaul player: the bar is their share of the team's box-score production,
// the gray tick their share of the team's minutes. Hover or tap a row for the detail card.
export default function ShareChart({ players, team, selected, onSelect }) {
  const max = Math.max(...players.map((p) => Math.max(p.share, p.min_share)));
  const pick = players.find((p) => p.id === selected) ?? players[0];

  return (
    <div className="bd-share">
      <div className="bd-legend" aria-hidden>
        <span><i className="bd-key bd-key--bar" /> Share of team production</span>
        <span><i className="bd-key bd-key--tick" /> Share of team minutes</span>
      </div>
      <ul className="bd-bars">
        {players.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              className={`bd-bar-row${p.id === pick.id ? " is-on" : ""}`}
              onClick={() => onSelect(p.id)}
              onMouseEnter={() => onSelect(p.id)}
              aria-label={`${p.name}: ${pct(p.share)} of production, ${pct(p.min_share)} of minutes`}
            >
              <span className="bd-bar-name">
                <span className="bd-full">{p.name}</span>
                <span className="bd-short">{shortName(p.name)}</span>
              </span>
              <span className="bd-bar-track">
                <span className="bd-bar" style={{ width: `${(p.share / max) * 100}%` }} />
                <span className="bd-tick" style={{ left: `${(p.min_share / max) * 100}%` }} />
              </span>
              <span className="bd-bar-val">{pct(p.share)}</span>
            </button>
          </li>
        ))}
      </ul>
      <Detail p={pick} team={team} />
    </div>
  );
}

function Detail({ p, team }) {
  const stats = [
    ["Games", p.gp],
    ["Minutes", int(p.min)],
    ["Points", int(p.pts)],
    ["Production per 40", num(p.per40)],
    ["Wins produced", `${num(p.wins)} of ${team.wins}`],
    ["Big East percentile", p.pct == null ? "Under 100 min" : ordinal(p.pct)],
  ];
  return (
    <div className="bd-detail" aria-live="polite">
      <div className="bd-detail-head">
        <strong>{p.name}</strong>
        <span>{[p.cls, p.pos, p.home].filter(Boolean).join(" · ")}</span>
      </div>
      <dl>
        {stats.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {p.prev && (
        <p className="bd-detail-prev">
          Last season{p.prev.team ? ` at ${p.prev.team}` : ""}: {num(p.prev.per40)} per 40 over {int(p.prev.min)} minutes.
        </p>
      )}
    </div>
  );
}
