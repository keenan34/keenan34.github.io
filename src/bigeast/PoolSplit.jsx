import { useState } from "react";
import { money, pct, shortName } from "./data.js";

// Three ways to split one pool across the roster. The amount starts blank, so no dollar
// figure sits next to a real athlete unless the reader types one in.
export default function PoolSplit({ players }) {
  const [raw, setRaw] = useState("");
  const pool = Number(raw.replace(/[^0-9]/g, "")) || 0;
  const equal = 1 / players.length;
  const show = (share) => (pool ? money(share * pool) : pct(share));

  return (
    <div className="bd-pool">
      <label className="bd-pool-input">
        <span>Pool to split (optional)</span>
        <span className="bd-money">
          <span aria-hidden>$</span>
          <input
            inputMode="numeric"
            placeholder="Type any amount"
            value={raw ? Number(raw.replace(/[^0-9]/g, "") || 0).toLocaleString("en-US") : ""}
            onChange={(e) => setRaw(e.target.value)}
          />
        </span>
      </label>
      <div className="bd-table-wrap">
        <table className="bd-table">
          <thead>
            <tr>
              <th scope="col">Player</th>
              <th scope="col">By production</th>
              <th scope="col">By minutes</th>
              <th scope="col">Equal</th>
            </tr>
          </thead>
          <tbody>
            {players.map((p) => (
              <tr key={p.id}>
                <th scope="row">
                  <span className="bd-full">{p.name}</span>
                  <span className="bd-short">{shortName(p.name)}</span>
                </th>
                <td className="bd-strong">{show(p.share)}</td>
                <td>{show(p.min_share)}</td>
                <td>{show(equal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="bd-note">
        An illustration, not a recommendation. Real decisions also weigh recruiting, retention,
        position need, injuries and Title IX, and box scores capture none of those.
      </p>
    </div>
  );
}
