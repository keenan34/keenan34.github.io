import { useMemo } from "react";
import * as THREE from "three";
import Hotspot from "./Hotspot.jsx";
import Antenna from "./Antenna.jsx";
import { SIDES, UP, right, solid, structure, windows } from "./structure.js";

// The Sears (Willis) Tower: nine square tubes bundled 3×3 that step back at 50, 66,
// 90 and 108 floors, in bronze glass behind black aluminum, and the two white antennas.
const FLOOR = 0.085;   // 108 floors ≈ 9.2 units
const PODIUM = 7;      // floors hidden behind the lobby podium
const LOUVERS = [[30, 33], [64, 67], [88, 91]];   // windowless mechanical floors
const BAYS = 5;

// Floors per tube, back row first (−z) to front row (+z), left (−x) to right (+x).
const FLOORS = [
  [66, 108, 90],
  [90, 108, 90],
  [50, 66, 50],
];
const floorsAt = (r, c) => FLOORS[r]?.[c] ?? PODIUM;

const ALUMINUM = "#191b20";
const FRAME = solid(ALUMINUM, 0.42, 0.6), ROOF = solid("#1c1f26", 0.6, 0.4), LOUVER = solid("#0c0d10", 0.7, 0.3);
const LOBBY = solid("#ffcf8c", 0.4, 0, 1.15), STEEL = solid("#8f959b", 0.35, 0.6), DOOR = solid("#4a3826", 0.3, 0, 0.5);

function build() {
  const s = structure();
  FLOORS.forEach((row, r) => row.forEach((top, c) => {
    for (const wall of SIDES) {
      // Only the part of a tube that rises above its neighbor shows.
      const low = floorsAt(r + wall.z, c + wall.x);
      if (top <= low) continue;
      const base = new THREE.Vector3(c - 1, 0, r - 1).addScaledVector(wall, 0.5), along = right(wall);
      const at = (u, floor) => base.clone().addScaledVector(along, u).addScaledVector(UP, floor * FLOOR);
      s.face([at(-0.5, low), at(0.5, low), at(0.5, top), at(-0.5, top)], wall,
        windows(ALUMINUM, 5 + r * 3 + c + wall.x * 9 + wall.z * 18 + 27, 0.39, 0.33), [[0, low / 2], [BAYS, low / 2], [BAYS, top / 2], [0, top / 2]]);
      for (let k = 0; k <= BAYS; k++) s.onWall(base, wall, (k / BAYS - 0.5) * 0.98, (low + top) / 2 * FLOOR, 0.011, 0.026, (top - low) * FLOOR, 0.022, FRAME);
      for (const [a, b] of LOUVERS) if (a >= low && b < top) s.onWall(base, wall, 0, (a + b) / 2 * FLOOR, 0.004, 0.98, (b - a) * FLOOR, 0.012, LOUVER);
    }
    s.box(c - 1, top * FLOOR - 0.06, r - 1, 1.05, 0.12, 1.05, ROOF);
  }));

  // Lobby podium: glass on the two street sides, with mullions, doors and a canopy.
  s.box(0, 0.3, 0, 3.5, 0.6, 3.5, solid("#15171d", 0.5, 0.4));
  for (const wall of SIDES.slice(0, 2)) {
    const base = wall.clone().multiplyScalar(1.75);
    s.onWall(base, wall, 0, 0.25, 0.005, 3.2, 0.32, 0.01, LOBBY);
    for (let k = 0; k <= 16; k++) s.onWall(base, wall, (k - 8) * 0.2, 0.25, 0.016, 0.022, 0.34, 0.03, FRAME);
    s.onWall(base, wall, 0, 0.31, 0.016, 3.2, 0.014, 0.028, FRAME);
    s.onWall(base, wall, 0, 0.22, 0.016, 0.5, 0.26, 0.026, DOOR);
    s.onWall(base, wall, 0, 0.45, 0.12, 1.1, 0.03, 0.24, STEEL);
  }
  return s.mesh();
}

export default function Tower({ onOpen }) {
  const tower = useMemo(build, []);
  const top = 108 * FLOOR;
  return (
    <Hotspot id="meet" onOpen={onOpen} position={[-1.6, 0.1, -3.4]} labelOffset={[0, 10, 0]}>
      <primitive object={tower} />
      {/* The twin antennas on the two 108-floor tubes. */}
      <Antenna position={[0.1, top, -0.9]} height={2.3} />
      <Antenna position={[0.1, top, 0.1]} height={2.0} />
    </Hotspot>
  );
}
