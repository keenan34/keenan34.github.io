import useWidth from "../witapp/useWidth.js";
import { int, lastName, num, ordinal, pct, shortName } from "./data.js";

// The whole team's production as one bar, one slice per player, with their share of
// minutes as a thin bar underneath in the same order. Hover, focus or tap a slice (or a
// name) to see that player.
export default function SplitBar({ players, team, selected, onSelect }) {
  const [ref, width] = useWidth(1000);
  const pick = players.find((p) => p.id === selected) ?? players[0];
  const slices = players.filter((p) => p.share > 0);

  // A label sits on a slice only when it fits: value on top, last name under it. Phones
  // use smaller label type, so narrower slices still get their value (and a name if it fits).
  const narrow = width < 600;
  const fitsValue = (p) => p.share * width >= pct(p.share).length * (narrow ? 8.8 : 10.4) + (narrow ? 4 : 14);
  const fitsName = (p) => p.share * width >= lastName(p.name).length * (narrow ? 6.6 : 7.7) + (narrow ? 6 : 14);

  return (
    <div className="sb">
      <div className="sb-bars" ref={ref}>
        <div className="sb-labels" aria-hidden>
          {slices.map((p) => (
            <span key={p.id} className={`sb-label${p.id === pick.id ? " is-on" : ""}`} style={{ width: `${p.share * 100}%` }}>
              {fitsValue(p) && <b className="num">{pct(p.share)}</b>}
              {/* An empty name line keeps every value on the same baseline. */}
              {fitsValue(p) && <em>{fitsName(p) ? lastName(p.name) : " "}</em>}
            </span>
          ))}
        </div>
        <div className="sb-row sb-row--prod">
          {slices.map((p, i) => (
            <button
              key={p.id}
              type="button"
              className={`sb-seg${i % 2 ? " is-alt" : ""}${p.id === pick.id ? " is-on" : ""}`}
              style={{ width: `${p.share * 100}%`, animationDelay: `${i * 45}ms` }}
              onMouseEnter={() => onSelect(p.id)}
              onFocus={() => onSelect(p.id)}
              onClick={() => onSelect(p.id)}
              aria-label={`${p.name}: ${pct(p.share)} of production, ${pct(p.min_share)} of minutes`}
            />
          ))}
        </div>
        <p className="sb-caption">Share of the team's production</p>
        <div className="sb-row sb-row--min" aria-hidden>
          {players.map((p, i) => (
            <span
              key={p.id}
              className={`sb-seg${i % 2 ? " is-alt" : ""}${p.id === pick.id ? " is-on" : ""}`}
              style={{ width: `${p.min_share * 100}%`, animationDelay: `${i * 45 + 120}ms` }}
            />
          ))}
        </div>
        <p className="sb-caption">Share of the team's minutes</p>
      </div>

      <div className="sb-detail" aria-live="polite">
        <div className="sb-who">
          <h2>{pick.name}</h2>
          <p>{[pick.cls, pick.pos, pick.home].filter(Boolean).join(" · ")}</p>
          {pick.prev && (
            <p className="sb-prev">
              Last season{pick.prev.team_id !== pick.team_id ? ` at ${pick.prev.team}` : ""}: {num(pick.prev.per40)} per 40 minutes.
            </p>
          )}
        </div>
        <dl className="sb-stats">
          <div><dt>Production</dt><dd className="num">{pct(pick.share)}</dd></div>
          <div><dt>Minutes</dt><dd className="num">{pct(pick.min_share)}</dd></div>
          <div><dt>Wins produced</dt><dd className="num">{num(pick.wins)}<small> of {team.wins}</small></dd></div>
          <div><dt>Per 40 minutes</dt><dd className="num">{num(pick.per40)}</dd></div>
          <div>
            <dt>Big East percentile</dt>
            <dd className="num">{pick.pct == null ? <small>under 100 min</small> : ordinal(pick.pct)}</dd>
          </div>
        </dl>
      </div>

      <ol className="sb-index">
        {players.map((p) => (
          <li key={p.id}>
            <button type="button" className={p.id === pick.id ? "is-on" : ""} onClick={() => onSelect(p.id)} onMouseEnter={() => onSelect(p.id)}>
              <span className="sb-index-name">
                <span className="full">{p.name}</span>
                <span className="short">{shortName(p.name)}</span>
              </span>
              <span className="num">{pct(p.share)}</span>
            </button>
          </li>
        ))}
      </ol>
      <p className="sb-foot">
        {int(players.reduce((s, p) => s + p.min, 0))} minutes across {players.length} players.
      </p>
    </div>
  );
}
