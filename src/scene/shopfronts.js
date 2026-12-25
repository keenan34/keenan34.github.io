import * as THREE from "three";
import { blocks } from "./riverfront.js";
import { SIDES, UP, right, solid, structure } from "./structure.js";

// Street level for the side-street buildings: stone piers, window frames, a door and
// cloth awnings over the lit shop windows that the facade shader draws.
const BASE = 0.42, BAY = 0.36;   // match the "lot" rule in RiverfrontBlocks
const FRAME = solid("#24282b", 0.5, 0.35), DOOR = solid("#3b2a20", 0.55);
const AWNINGS = ["#2f5a48", "#7a2e2a", "#26395a"].map((c) => solid(c, 0.85));

export function buildShopfronts(stone) {
  const s = structure();
  blocks.forEach(([x, z, w, d], i) => {
    const trim = solid(stone[i % stone.length], 0.85), cloth = AWNINGS[i % AWNINGS.length];
    SIDES.forEach((wall, side) => {
      const width = wall.x ? d : w, depth = wall.x ? w : d;
      const base = new THREE.Vector3(x, 0.1, z).addScaledVector(wall, depth / 2), along = right(wall);
      const bays = Math.max(1, Math.floor(width / BAY + 0.5)), bay = width / bays, door = bays >> 1;
      const put = (u, y, out, bw, h, bd, info) => s.onWall(base, wall, u, y, out, bw, h, bd, info);
      for (let k = 0; k <= bays; k++) put((k / bays - 0.5) * width, BASE / 2, 0.016, 0.055, BASE, 0.034, trim);
      put(0, 0.027, 0.014, width, 0.054, 0.03, trim);
      for (let k = 0; k < bays; k++) {
        const u = ((k + 0.5) / bays - 0.5) * width;
        put(u, 0.3, 0.006, bay * 0.84, 0.014, 0.014, FRAME);
        if (k === door) { put(u, 0.17, 0.012, bay * 0.5, 0.25, 0.026, DOOR); continue; }
        put(u, 0.2, 0.006, 0.014, 0.3, 0.014, FRAME);
        // Awnings only on the two street sides, over every other window.
        if (side > 1 || (k + i) % 2) continue;
        const at = (e, y, out) => base.clone().addScaledVector(along, u + e * bay * 0.46).addScaledVector(UP, y).addScaledVector(wall, out);
        const [a, b, c, e] = [at(-1, 0.385, 0.03), at(1, 0.385, 0.03), at(1, 0.3, 0.17), at(-1, 0.3, 0.17)];
        const drop = (p) => p.clone().addScaledVector(UP, -0.035);
        s.face([a, b, c, e], UP, cloth);
        s.face([a, b, c, e], UP.clone().negate(), cloth);
        s.face([e, c, drop(c), drop(e)], wall, cloth);
        s.face([a, e, drop(e), drop(a)], along.clone().negate(), cloth);
        s.face([b, c, drop(c), drop(b)], along, cloth);
      }
    });
  });
  return s.mesh();
}
