import { ExternalLink, FileText, Mail } from "lucide-react";
import { person, links, experience, education, skills } from "../data/portfolioData.js";

function Heading({ children }) {
  return <h3 className="mb-3 text-lg font-semibold text-ink">{children}</h3>;
}

export default function AboutPanel() {
  const actions = [
    [links.resume, "Résumé", FileText, true],
    [links.github, "GitHub", ExternalLink],
    [links.linkedin, "LinkedIn", ExternalLink],
    [`mailto:${links.email}`, "Email", Mail],
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-center text-center">
        <img src={person.photo} alt={person.photoAlt} width="360" height="450"
          className="h-24 w-24 rounded-[var(--radius-ui)] object-cover object-top grayscale" />
        <p className="mt-3 text-xl font-bold leading-tight text-ink sm:text-2xl">{person.name}</p>
        <p className="text-sm text-mist">{person.role} · {person.city}</p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {actions.map(([href, label, Icon, primary]) => (
          <a key={label} href={href} target="_blank" rel="noopener"
            className={`inline-flex items-center justify-center gap-2 rounded-[var(--radius-ui)] px-3 py-2.5 text-sm font-semibold transition-colors ${
              primary ? "bg-sign-ink text-sign hover:bg-white" : "border border-edge text-ink hover:border-mist"
            }`}>
            <Icon size={16} aria-hidden="true" /> {label}
          </a>
        ))}
      </div>

      <div className="space-y-3 text-[0.95rem] leading-relaxed text-mist">
        <p className="text-ink">{person.pitch}</p>
        {person.about.map((t) => <p key={t}>{t}</p>)}
      </div>

      <section>
        <Heading>Experience</Heading>
        <div className="space-y-5">
          {experience.map((e) => (
            <div key={e.org}>
              <p className="font-semibold text-ink">{e.org}</p>
              <p className="text-sm text-mist">{e.title} · {e.when}</p>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-mist">
                {e.points.map((pt) => <li key={pt}>{pt}</li>)}
              </ul>
            </div>
          ))}
          <div>
            <p className="font-semibold text-ink">{education.org}</p>
            <p className="text-sm text-mist">{education.title} · {education.when}</p>
            <p className="mt-2 text-sm text-mist">{education.note}</p>
          </div>
        </div>
      </section>

      <section>
        <Heading>Tools</Heading>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-4">
          {skills.map((s) => (
            <div key={s.group}>
              <dt className="text-sm font-semibold text-ink">{s.group}</dt>
              <dd className="mt-1 text-sm leading-snug text-mist">{s.items}</dd>
            </div>
          ))}
        </dl>
      </section>

      <p className="text-center text-sm text-mist">{person.openTo}</p>
    </div>
  );
}
