import { links } from "../data/portfolioData.js";

export default function MeetingPanel() {
  return (
    <div className="px-5 pb-6 text-ink sm:px-7 sm:pb-8">
      <p className="text-pretty text-[1.05rem] leading-relaxed">Meet for 30 minutes over Zoom. Weekday afternoons, 1–5 p.m. Chicago time.</p>
      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
        {links.booking && <a className="sign-button" href={links.booking}>Book a 30-minute Zoom call</a>}
        <a className="sign-link" href={`mailto:${links.email}?subject=Meeting%20request`}><span>Email Keenan</span></a>
      </div>
    </div>
  );
}
