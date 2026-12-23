import { lazy, Suspense, useEffect, useState } from "react";
import { AnimatePresence, MotionConfig } from "framer-motion";
import Hud from "./ui/Hud.jsx";
import Drawer from "./ui/Drawer.jsx";
import ProjectsPanel from "./ui/ProjectsPanel.jsx";
import MeetingPanel from "./ui/MeetingPanel.jsx";
import AboutPanel from "./ui/AboutPanel.jsx";
import PlainPortfolio from "./ui/PlainPortfolio.jsx";
import { LabelLayer } from "./scene/labels.jsx";
import Sky from "./ui/Sky.jsx";
import { useTimeOfDay } from "./scene/timeOfDay.js";

const Scene = lazy(() => import("./scene/Scene.jsx"));

const hasWebGL = (() => {
  try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; }
})();
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
// ?bare renders only the scene, for making the link preview image.
const bare = new URLSearchParams(location.search).has("bare");

// Projects opens on the left (camera frames the station on the right), About on the right.
const PANELS = {
  meet: { title: "Meet with Keenan", side: "right", fit: true, Body: MeetingPanel },
  projects: { title: "Projects", side: "left", fit: true, Body: ProjectsPanel },
  about: { title: "About", side: "right", Body: AboutPanel },
};

export default function App() {
  const [open, setOpen] = useState(null);
  const [paused, setPaused] = useState(prefersReducedMotion);
  // "loading" until the diorama's first frame is drawn, "revealing" while it settles
  // in, then "arrived"; labels and the hint wait for it.
  const [phase, setPhase] = useState("loading");
  const arrived = phase === "arrived";
  const night = useTimeOfDay();

  // Opening a link like keenan34.github.io/#projects goes straight to that panel.
  useEffect(() => {
    const fromHash = () => {
      const key = location.hash.slice(1);
      if (PANELS[key]) setOpen(key);
    };
    fromHash();
    addEventListener("hashchange", fromHash);
    return () => removeEventListener("hashchange", fromHash);
  }, []);
  useEffect(() => {
    const want = open ? `#${open}` : "";
    if (location.hash !== want) history.replaceState(null, "", want || location.pathname + location.search);
  }, [open]);

  if (!hasWebGL) return <MotionConfig reducedMotion="user"><PlainPortfolio /></MotionConfig>;

  const panel = open && PANELS[open];
  return (
    <MotionConfig reducedMotion="user">
    <div className="relative h-full w-full">
      <Sky night={night} />
      <Suspense fallback={null}>
        <Scene view={open} onOpen={setOpen} onClose={() => setOpen(null)} paused={paused} onReveal={() => setPhase("revealing")} onArrived={() => setPhase("arrived")} />
      </Suspense>
      {!bare && <LabelLayer hidden={!arrived || !!open} onOpen={setOpen} />}
      {!bare && <Hud
        night={night}
        paused={paused}
        onTogglePause={() => setPaused((p) => !p)}
        section={panel && panel.side}
        onBack={() => setOpen(null)}
        phase={phase}
      />}
      <AnimatePresence>
        {panel && (
          <Drawer key={open} title={panel.title} side={panel.side} fit={panel.fit} onClose={() => setOpen(null)}>
            <panel.Body onOpen={setOpen} />
          </Drawer>
        )}
      </AnimatePresence>
    </div>
    </MotionConfig>
  );
}
