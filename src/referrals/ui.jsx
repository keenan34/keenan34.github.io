// Shared pieces for the referral pages.

export const STOPS = ["New", "Referred", "Applied", "Interviewing"];

// A job's progress as four stops on a line: filled stops are done, the ringed one is current.
export function Route({ stop }) {
  const at = Math.max(0, STOPS.indexOf(stop));
  return (
    <ol className="ref-route" aria-label={`Progress: ${STOPS[at]}`}>
      {STOPS.map((s, i) => (
        <li key={s} className={i < at ? "is-past" : i === at ? "is-here" : ""} aria-current={i === at ? "step" : undefined}>
          <span className="ref-route__dot" />
          <span className="ref-route__label">{s}</span>
        </li>
      ))}
    </ol>
  );
}
