import { ExternalLink, FileText } from "lucide-react";
import { person, links, experience, education, skills } from "../data/portfolioData.js";

function Heading({ children }) {
  return <h3 className="mb-4 text-2xl leading-tight text-sign-ink">{children}</h3>;
}

// `Name` is the tag for Keenan's name: the plain page has no other main heading.
export default function AboutPanel({ Name = "p" }) {
  return (
    <div className="px-5 pb-8 text-pretty sm:px-7">
      <div className="flex items-end gap-5 sm:gap-6">
        <img src={person.photo} alt={person.photoAlt} width="360" height="450"
          className="aspect-[4/5] h-auto w-28 shrink-0 object-cover object-top grayscale sm:w-44" />
        <div className="min-w-0">
          <Name className="text-2xl leading-tight text-sign-ink sm:text-[1.75rem]">{person.name}</Name>
          <p className="mt-1 text-[0.95rem] leading-snug text-mist sm:text-base">{person.role} in {person.city}</p>
          <a href={links.resume} target="_blank" rel="noopener" className="sign-button mt-4">
            <FileText size={18} aria-hidden="true" /> Résumé
          </a>
        </div>
      </div>
      <p className="mt-3 flex flex-wrap gap-x-6">
        <a href={links.github} target="_blank" rel="noopener" className="sign-link"><span>GitHub</span> <ExternalLink size={14} aria-hidden="true" /></a>
        <a href={links.linkedin} target="_blank" rel="noopener" className="sign-link"><span>LinkedIn</span> <ExternalLink size={14} aria-hidden="true" /></a>
        <a href={`mailto:${links.email}`} className="sign-link"><span>Email</span></a>
      </p>

      <div className="mt-4 space-y-4 leading-relaxed text-mist">
        <p className="text-[1.05rem] text-ink">{person.pitch}</p>
        {person.about.map((t) => <p key={t}>{t}</p>)}
      </div>

      <section className="mt-12">
        <Heading>Experience</Heading>
        <div className="space-y-8">
          {experience.map((e) => (
            <div key={e.org}>
              <p className="text-lg leading-tight text-ink">{e.org}</p>
              <p className="mt-1 text-[0.95rem] text-mist">{e.title}, {e.when}</p>
              <div className="mt-3 space-y-3 text-[0.95rem] leading-relaxed text-mist">
                {e.points.map((pt) => <p key={pt}>{pt}</p>)}
              </div>
            </div>
          ))}
          <div>
            <p className="text-lg leading-tight text-ink">{education.org}</p>
            <p className="mt-1 text-[0.95rem] text-mist">{education.title}, {education.when}</p>
            <p className="mt-3 text-[0.95rem] leading-relaxed text-mist">{education.note}</p>
          </div>
        </div>
      </section>

      <section className="mt-12">
        <Heading>Tools</Heading>
        <dl className="space-y-3 text-[0.95rem] leading-relaxed">
          {skills.map((s) => (
            <div key={s.group} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-4 sm:grid-cols-[6.5rem_minmax(0,1fr)]">
              <dt className="text-ink">{s.group}</dt>
              <dd className="text-mist">{s.items}</dd>
            </div>
          ))}
        </dl>
      </section>

      <p className="mt-10 text-ink">{person.openTo}</p>
    </div>
  );
}
