import * as THREE from "three";
import { trackZ } from "./riverfront.js";
import { UP, solid, structure } from "./structure.js";

// The elevated structure: steel bents, two plate girders, wooden ties and polished rails,
// all following the same centerline as the moving cars.
export const TRACK_Y = 3.4;
const START = -7.02, END = 7.38;
const STEEL = solid("#475569", 0.6, 0.5), WOOD = solid("#5b4636", 0.9), BOARD = solid("#66503e", 0.9);
const RAIL = solid("#b9b6b0", 0.28, 0.85), RUST = solid("#7a6553", 0.7, 0.3);

// Strips that run the length of the track: [offset from center, width, bottom, top, finish].
const mirror = (o, ...rest) => [[-o, ...rest], [o, ...rest]];
const STRIPS = [
  ...mirror(0.5, 0.05, -0.13, 0.07, STEEL),
  ...mirror(0.5, 0.12, -0.13, -0.11, STEEL),
  ...mirror(0.5, 0.12, 0.055, 0.075, STEEL),
  ...mirror(0.41, 0.075, 0.12, 0.14, RUST),
  ...mirror(0.41, 0.045, 0.14, 0.192, RAIL),
  ...mirror(0.57, 0.05, 0.125, 0.165, BOARD),
];

// Center, direction and sideways direction of the track at x.
function frame(x) {
  const slope = 0.15 * Math.max(0, x);
  return {
    at: new THREE.Vector3(x, TRACK_Y, trackZ(x)),
    along: new THREE.Vector3(1, 0, slope).normalize(),
    across: new THREE.Vector3(-slope, 0, 1).normalize(),
  };
}

export function buildTrack() {
  const s = structure();
  // The west half is straight, so only the curve needs short steps.
  const stops = [START, ...Array.from({ length: 25 }, (_, i) => END * i / 24)].map(frame);
  for (const [offset, width, bottom, top, info] of STRIPS) {
    const ring = ({ at, across }) => [[-1, bottom], [1, bottom], [1, top], [-1, top]]
      .map(([side, y]) => at.clone().addScaledVector(across, offset + side * width / 2).addScaledVector(UP, y));
    const rings = stops.map(ring);
    for (let i = 0; i < rings.length - 1; i++) {
      const a = rings[i], b = rings[i + 1], { across } = stops[i];
      [UP.clone().negate(), across, UP, across.clone().negate()].forEach((out, k) => {
        const j = (k + 1) % 4;
        s.face([a[k], b[k], b[j], a[j]], out, info);
      });
    }
    s.face(rings[0], stops[0].along.clone().negate(), info);
    s.face(rings.at(-1), stops.at(-1).along, info);
  }

  for (let x = START + 0.05; x < END; x += 0.175 / Math.hypot(1, 0.15 * Math.max(0, x))) {
    const { at, along, across } = frame(x);
    s.block(at.addScaledVector(UP, 0.1), [along.multiplyScalar(0.043), UP.clone().multiplyScalar(0.025), across.multiplyScalar(0.62)], WOOD);
  }

  for (const x of [-6.6, -3.4, -0.2, 3, 5.6, 6.9]) {
    const { at, along, across } = frame(x);
    // A box in the bent's own axes: sideways offset, height, then its size.
    const member = (side, y, w, h, d, tilt = 0) => {
      const up = UP.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(across, Math.sin(tilt));
      const wide = across.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(UP, -Math.sin(tilt));
      s.block(at.clone().setY(y).addScaledVector(across, side), [along.clone().multiplyScalar(w / 2), up.multiplyScalar(h / 2), wide.multiplyScalar(d / 2)], STEEL);
    };
    for (const side of [-1, 1]) {
      member(side * 0.45, TRACK_Y / 2 - 0.06, 0.18, TRACK_Y - 0.12, 0.18);
      member(side * 0.26, TRACK_Y - 0.5, 0.13, 0.8, 0.1, side * 0.64);
    }
    member(0, TRACK_Y - 0.19, 0.24, 0.13, 1.2);
  }
  return s.mesh();
}
