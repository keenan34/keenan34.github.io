import { useMemo } from "react";
import Antenna from "./Antenna.jsx";
import { SIDES, UP, right, solid, structure, windows } from "./structure.js";

// The John Hancock Center: a tapered black tower held up by the steel X braces you can
// see. Each pair of braces crosses the full width, and the bays shorten toward the top.
const H = 7.6, FOOT = 0.813, TOP = 0.509;
const TIES = [0, 0.235, 0.45, 0.645, 0.825, 0.985];
const BLACK = "#15171a", STEEL = solid("#8f97a3", 0.45, 0.5, 0.16), CROWN = solid("#fff1d6", 0.5, 0, 1.3);
const half = (t) => FOOT + (TOP - FOOT) * t;

function build() {
  const s = structure();
  SIDES.forEach((wall, i) => {
    const out = wall.clone().addScaledVector(UP, (FOOT - TOP) / H).normalize(), along = right(wall);
    // A point on the sloping wall: x from −1 to 1 across it, t from 0 to 1 up it.
    const at = (x, t, off = 0) => wall.clone().multiplyScalar(half(t)).addScaledVector(along, x * half(t)).addScaledVector(UP, t * H).addScaledVector(out, off);
    const glass = windows(BLACK, i + 1, 0.36, 0.32), rows = 12;
    for (let r = 0; r < rows; r++) {
      const a = r / rows, b = (r + 1) / rows;
      s.face([at(-1, a), at(1, a), at(1, b), at(-1, b)], out, glass, [[0, a * 40], [7, a * 40], [7, b * 40], [0, b * 40]]);
    }
    for (let k = 1; k < TIES.length; k++) {
      const a = TIES[k - 1], b = TIES[k];
      s.beam(at(-0.96, a, 0.02), at(0.96, b, 0.02), out, 0.052, 0.034, STEEL);
      s.beam(at(0.96, a, 0.026), at(-0.96, b, 0.026), out, 0.052, 0.034, STEEL);
      s.beam(at(-1, b, 0.022), at(1, b, 0.022), out, 0.05, 0.04, STEEL);
    }
    for (const x of [-0.975, 0.975]) s.beam(at(x, 0, 0.014), at(x, 0.99, 0.014), out, 0.07, 0.05, STEEL);
    s.beam(at(-0.9, 0.967, 0.012), at(0.9, 0.967, 0.012), out, 0.05, 0.014, CROWN);
  });
  s.box(0, H + 0.08, 0, 1.05, 0.16, 1.05, solid("#0f1114", 0.55, 0.4));
  return s.mesh();
}

export default function Hancock({ position }) {
  const tower = useMemo(build, []);
  return (
    <group position={position}>
      <primitive object={tower} />
      <Antenna position={[-0.25, H + 0.16, 0]} height={1.9} radius={0.05} />
      <Antenna position={[0.25, H + 0.16, 0]} height={1.7} radius={0.05} />
    </group>
  );
}
