import { ArrowLeft, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { person } from "../data/portfolioData.js";
import { DRAWER_WIDTH } from "./Drawer.jsx";

// Compact transit-sign controls sit beside the editorial title.
const plate = "bg-sign text-sign-ink rounded-[var(--radius-ui)] border border-edge";

// index.html paints the name before any script runs and starts its rise-in animation.
// React then replaces that markup, which would restart the animation; offsetting the
// delay by the time already elapsed picks it up where the first copy was.
const sinceLoad = (delay) => ({ animationDelay: `${delay - performance.now()}ms` });

export default function Hud({ paused, onTogglePause, section, onBack, night, phase }) {
  const [mountedAt] = useState(() => ({ name: sinceLoad(150), role: sinceLoad(420) }));

  // One pill at the bottom: "Loading the riverfront" if the scene is slow to appear
  // (Firefox, older devices), nothing while it settles in, then "Drag to explore".
  // The text stays put while the pill fades out, so it never swaps mid-fade.
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setSlow(true), 900);
    return () => clearTimeout(id);
  }, []);
  const hint = phase === "arrived" ? "Drag to explore" : phase === "loading" && slow ? "Loading the riverfront" : null;
  const lastHint = useRef(hint);
  if (hint) lastHint.current = hint;
  // Center the Back sign in the open part of the screen, beside the drawer.
  const backLeft =
    section === "left" ? `calc(50% + ${DRAWER_WIDTH / 2}px)` : section === "right" ? `calc(50% - ${DRAWER_WIDTH / 2}px)` : "50%";

  return (
    <>
      <header hidden={!!section} className={night < 0.3 ? "river-title river-title-day" : "river-title"}>
        <h1 style={mountedAt.name}>{person.name}</h1>
        <p className="river-role" style={mountedAt.role}>{person.role} in {person.city}</p>
      </header>

      <button
        type="button"
        onClick={onTogglePause}
        className={`absolute right-4 top-4 grid h-10 w-10 font-sign place-items-center transition-colors hover:text-white sm:right-6 sm:top-6 ${plate}`}
        aria-label={paused ? "Play animation" : "Pause animation"}
        title={paused ? "Play animation" : "Pause animation"}
      >
        {paused ? <Play size={16} /> : <Pause size={16} />}
      </button>

      {!section && <a href="#meet" className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:bg-sign focus:text-sign-ink">Meet with Keenan</a>}
      <p className="river-hint" data-show={!!hint && !section} data-busy={phase === "loading"} aria-live="polite">
        <span>{lastHint.current}</span>
      </p>

      <AnimatePresence>
        {section && (
          <motion.button
            type="button"
            onClick={onBack}
            className={`fixed bottom-6 z-30 hidden -translate-x-1/2 items-center gap-2 px-4 py-2.5 font-sign text-sm font-semibold transition-colors hover:bg-sign-ink hover:text-sign sm:inline-flex ${plate}`}
            style={{ left: backLeft }}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.3, delay: 0.25 }}
          >
            <ArrowLeft size={16} aria-hidden="true" /> Back to full view
          </motion.button>
        )}
      </AnimatePresence>
    </>
  );
}
