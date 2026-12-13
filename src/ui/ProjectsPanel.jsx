import { ExternalLink } from "lucide-react";
import { projects } from "../data/portfolioData.js";

export default function ProjectsPanel() {
  return (
    <div className="space-y-8">
      {projects.map((p) => (
        <article key={p.name}>
          <h3 className="text-lg font-semibold text-ink">{p.name}</h3>
          <p className="mt-1 text-ink">{p.pitch}</p>
          {p.links.length > 0 && (
            <p className="mt-2 flex flex-wrap gap-4 text-sm">
              {p.links.map((l) => {
                // Pages on this site open in the same tab, so the back button returns here.
                const external = !l.href.startsWith("/");
                return (
                  <a key={l.href} href={l.href} {...(external && { target: "_blank", rel: "noopener" })} className="inline-flex items-center gap-1 font-medium text-ink underline decoration-mist underline-offset-4 hover:decoration-ink">
                    {l.label} {external && <ExternalLink size={13} aria-hidden="true" />}
                  </a>
                );
              })}
            </p>
          )}
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-mist">
            {p.points.map((pt) => <li key={pt}>{pt}</li>)}
          </ul>
          {p.apps && (
            <dl className="mt-4 grid gap-3 sm:grid-cols-2">
              {p.apps.map((a) => (
                <div key={a.name} className={a.name === "Jobs" ? "sm:col-span-2" : ""}>
                  <dt className="font-semibold text-ink">{a.name}</dt>
                  <dd className="mt-0.5 text-sm text-mist">{a.text}</dd>
                </div>
              ))}
            </dl>
          )}
          <p className="mt-3 text-sm text-mist">{p.stack.join(" · ")}</p>
        </article>
      ))}
    </div>
  );
}
