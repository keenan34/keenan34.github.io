import { links } from "../data/portfolioData.js";

export default function MeetingPanel() {
  return (
    <div className="space-y-4 text-ink">
      <p>Meet for 30 minutes over Zoom. Weekday afternoons, 1–5 p.m. Chicago time.</p>
      {links.booking && <a className="block font-semibold underline" href={links.booking}>Book a 30-minute Zoom call</a>}
      <a className="inline-block rounded-[var(--radius-ui)] border border-edge px-4 py-2 font-semibold" href={`mailto:${links.email}?subject=Meeting%20request`}>Email Keenan</a>
    </div>
  );
}
