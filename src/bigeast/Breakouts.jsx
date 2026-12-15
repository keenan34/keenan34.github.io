import { num, shortName, signed } from "./data.js";

// Change in production per 40 from last season to this one, for DePaul's rotation players
// who also played real minutes last season. Bars grow left or right from zero.
export function DePaulChanges({ players }) {
  const rows = players.filter((p) => p.delta != null).sort((a, b) => b.delta - a.delta);
  if (!rows.length) return <p className="bd-note">No DePaul rotation player has enough minutes in both seasons yet.</p>;
  const max = Math.max(...rows.map((p) => Math.abs(p.delta)));
  return (
    <ul className="bd-diverge">
      {rows.map((p) => (
        <li key={p.id}>
          <span className="bd-div-name">
            <span className="full">{p.name}</span>
            <span className="short">{shortName(p.name)}</span>
            <small>{num(p.prev.per40)}{p.prev.team_id !== p.team_id ? ` at ${p.prev.team}` : ""} → {num(p.per40)}</small>
          </span>
          <span className="bd-div-track">
            <span
              className={`bd-div-bar ${p.delta >= 0 ? "is-up" : "is-down"}`}
              style={p.delta >= 0
                ? { left: "50%", width: `${(p.delta / max) * 50}%` }
                : { right: "50%", width: `${(-p.delta / max) * 50}%` }}
            />
          </span>
          <span className="bd-div-val">{signed(p.delta)}</span>
        </li>
      ))}
    </ul>
  );
}

// The biggest jumps anywhere in the Big East.
export function BigEastBreakouts({ players, depaulId, count = 8 }) {
  const rows = players.filter((p) => p.delta != null).sort((a, b) => b.delta - a.delta).slice(0, count);
  return (
    <div className="bd-table-wrap">
      <table className="bd-table">
        <thead>
          <tr>
            <th scope="col">Player</th>
            <th scope="col"><span className="full">Last season</span><span className="short">Last</span></th>
            <th scope="col"><span className="full">This season</span><span className="short">Now</span></th>
            <th scope="col">Change</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.id} className={p.team_id === depaulId ? "is-us" : ""}>
              <th scope="row">
                <span className="full">{p.name}</span>
                <span className="short">{shortName(p.name)}</span>
                <small>{p.team}{p.prev.team_id !== p.team_id ? ` (from ${p.prev.team})` : ""}</small>
              </th>
              <td>{num(p.prev.per40)}</td>
              <td>{num(p.per40)}</td>
              <td className="bd-strong">{signed(p.delta)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
