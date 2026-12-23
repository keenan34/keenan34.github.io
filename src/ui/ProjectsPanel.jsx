import { useId, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronDown, ExternalLink } from "lucide-react";
import { projects } from "../data/portfolioData.js";

// Laid out like the arrival board at the Wellington station: every project is one row,
// and the open row turns the board's green. One project is open at a time.
export default function ProjectsPanel() {
  const [open, setOpen] = useState(null);
  return (
    <ul className="border-b border-edge">
      {projects.map((p) => (
        <ProjectRow key={p.name} project={p} open={open === p.name}
          onToggle={() => setOpen(open === p.name ? null : p.name)} />
      ))}
    </ul>
  );
}

function ProjectRow({ project: p, open, onToggle }) {
  const id = useId();
  const row = useRef(null);
  const still = useReducedMotion();
  return (
    <li ref={row} className="border-t border-edge">
      <h3>
        <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={open ? id : undefined}
          className={`board-row group flex w-full items-center gap-4 px-5 py-3 text-left sm:px-7 sm:py-4 ${open ? "bg-board" : ""}`}>
          <span className="min-w-0 flex-1">
            <span className="block text-xl leading-tight text-sign-ink sm:text-[1.4rem]">{p.name}</span>
            <span className={`mt-1 block text-[0.9rem] leading-snug sm:text-base ${open ? "text-sign-ink" : "text-mist"}`}>{p.summary}</span>
          </span>
          <ChevronDown size={22} aria-hidden="true"
            className={`shrink-0 transition-transform duration-300 group-hover:text-sign-ink ${open ? "rotate-180 text-sign-ink" : "text-mist"}`} />
        </button>
      </h3>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div id={id} className="overflow-hidden"
            initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }}
            transition={{ duration: still ? 0 : 0.32, ease: [0.16, 0.84, 0.3, 1] }}
            // Another row may have closed above this one, so bring its name back to the top.
            onAnimationComplete={(to) => to.height === "auto" && row.current?.scrollIntoView({ block: "start", behavior: still ? "auto" : "smooth" })}>
            <Details project={p} />
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

function Details({ project: p }) {
  return (
    <div className="px-5 pt-5 pb-8 text-pretty sm:px-7">
      <p className="text-[1.05rem] leading-relaxed text-ink">{p.pitch}</p>
      {p.links.length > 0 && (
        <p className="mt-2 flex flex-wrap gap-x-6">
          {p.links.map((l) => {
            // Pages on this site open in the same tab, so the back button returns here.
            const external = !l.href.startsWith("/");
            return (
              <a key={l.href} href={l.href} {...(external && { target: "_blank", rel: "noopener" })} className="sign-link">
                <span>{l.label}</span> {external && <ExternalLink size={14} aria-hidden="true" />}
              </a>
            );
          })}
        </p>
      )}
      <div className="mt-3 space-y-3 text-[0.95rem] leading-relaxed text-mist">
        {p.points.map((pt) => <p key={pt}>{pt}</p>)}
      </div>
      {p.apps && (
        <dl className="mt-6 space-y-4">
          {p.apps.map((a) => (
            <div key={a.name}>
              <dt className="text-ink">{a.name}</dt>
              <dd className="mt-0.5 text-[0.95rem] leading-relaxed text-mist">{a.text}</dd>
            </div>
          ))}
        </dl>
      )}
      <p className="mt-6 text-[0.95rem] text-ink">{p.stack.join(", ")}</p>
    </div>
  );
}
