import { useMemo } from "react";
import { solid, structure, tiles } from "./structure.js";

// The Crown Fountain: two glass-block towers facing each other across a sheet of water
// on black granite. The faces that look at each other are the screens, and both towers
// glow softly after dark.
const GLASS = tiles("#c4d8dc", 0.16, 0.55, [0.09, 1.5 / 18]), SCREEN = tiles("#9fd0e6", 0.2, 0.95, [0.1, 0.1]);
const GRANITE = tiles("#2b3136", 0.12, 0, [0.2, 0.15]), CURB = solid("#4a5157", 0.55), STEEL = solid("#8c969b", 0.35, 0.6);

function build() {
  const s = structure();
  s.box(0, 0.012, 0, 3.4, 0.03, 0.9, GRANITE);
  for (const side of [-1, 1]) {
    s.box(0, 0.018, side * 0.47, 3.48, 0.036, 0.04, CURB);
    s.box(side * 1.72, 0.018, 0, 0.04, 0.036, 0.9, CURB);
    const x = side * 1.45;
    s.box(x, 0.045, 0, 0.42, 0.05, 0.66, STEEL);
    s.box(x, 0.82, 0, 0.36, 1.5, 0.6, GLASS);
    s.box(x - side * 0.182, 0.82, 0, 0.012, 1.3, 0.5, SCREEN);
    s.box(x, 1.583, 0, 0.4, 0.026, 0.64, STEEL);
  }
  return s.mesh();
}

export default function CrownFountain({ position }) {
  const fountain = useMemo(build, []);
  return <primitive object={fountain} position={position} />;
}
