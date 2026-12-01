// Shared look for the referral pages: CTA platform signage. Each company rides its own
// 'L' line color, and a job's progress is drawn as stops along that line.

// Darker variants of yellow and pink would be needed for contrast, so they are left out.
const LINES = ["#c60c30", "#00a1de", "#009b3a", "#f9461c", "#522398", "#62361b"];

export function lineColor(company = "") {
  // Seed and multiplier picked so the first six companies in the admin list all get different lines.
  let h = 11;
  for (const ch of company.toLowerCase()) h = (h * 33 + ch.charCodeAt(0)) >>> 0;
  return LINES[h % LINES.length];
}

export const STOPS = ["New", "Referred", "Applied", "Interviewing"];

// Admin statuses mapped onto the four public stops.
export function stopFor(status) {
  if (status === "Interviewing" || status === "Offer") return "Interviewing";
  if (status === "Applied") return "Applied";
  if (status === "Referred") return "Referred";
  return "New";
}

// The route strip: filled stops have been reached, the current stop is a ringed station.
export function Route({ stop, color, compact = false }) {
  const at = Math.max(0, STOPS.indexOf(stop));
  return (
    <ol className={`ref-route${compact ? " ref-route--compact" : ""}`} style={{ "--line": color }}
      aria-label={`Progress: ${STOPS[at]}`}>
      {STOPS.map((s, i) => (
        <li key={s} className={i < at ? "is-past" : i === at ? "is-here" : ""} aria-current={i === at ? "step" : undefined}>
          <span className="ref-route__dot" />
          {!compact && <span className="ref-route__label">{s}</span>}
        </li>
      ))}
    </ol>
  );
}

// Line name plate, like the colored bar above a platform sign.
export function LinePlate({ company, count }) {
  return (
    <div className="ref-plate" style={{ "--line": lineColor(company) }}>
      <span className="ref-plate__name">{company}</span>
      {count != null && <span className="ref-plate__count">{count} {count === 1 ? "role" : "roles"}</span>}
    </div>
  );
}
