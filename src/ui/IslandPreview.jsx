import IslandTrain from "./IslandTrain.jsx";
import { useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import RiverMotion from "./RiverMotion.jsx";
import { person } from "../data/portfolioData.js";
import "./IslandPreview.css";

export default function IslandPreview({ onOpen, section }) {
  const image = useRef(null);
  const reduce = useReducedMotion();
  const [override, setOverride] = useState(null);
  const paused = override ?? reduce;
  return <main className="island-preview" inert={!!section}>
    <header className="island-intro">
      <p className="island-location">{person.city}, Illinois</p>
      <h1>{person.name}</h1>
      <p className="island-role">{person.role}</p>
      <nav aria-label="Portfolio sections">
        <button onClick={() => onOpen("projects")}>Projects <span aria-hidden="true">&#8599;</span></button>
        <button onClick={() => onOpen("about")}>About <span aria-hidden="true">&#8599;</span></button>
      </nav>
      <button className="water-toggle" onClick={() => setOverride(!paused)}>{paused ? "Play island animation" : "Pause island animation"}</button>
    </header>
    <div className="island-art" data-section={section || undefined}>
      <img ref={image} src="./chicago-empty-track.jpg" alt="A floating miniature Chicago at dusk, with the elevated train curving above the Bean beside the river." />
      <RiverMotion image={image} paused={paused || !!section} />
      <IslandTrain paused={paused || !!section} onOpen={() => onOpen("projects")} />
      <button className="island-hit bean-hit" onClick={() => onOpen("about")} aria-label="Open About via the Bean"><span>About</span></button>
    </div>
  </main>;
}
