import * as THREE from "three";

// All shoreline pieces sample the same channel so steps, water and bridges meet.
export const channel = (x) => 3.35 + 0.055 * (x + 3) ** 2;
export const halfWidth = (x) => 2.1 + 0.18 * Math.cos(x * 0.4);
export const farBank = (x) => channel(x) - halfWidth(x);
export const nearBank = (x) => channel(x) + halfWidth(x);
export const lamps = [
  [-5.4, farBank(-5.4) - 0.22], [0.7, farBank(0.7) - 0.22],
  [5.8, farBank(5.8) - 0.22], [2, nearBank(2) + 0.22],
  [6.9, nearBank(6.9) + 0.22],
];
export const beanPosition = [4, 0.14, nearBank(4) + 1.95];
export const trackZ = (x) => 0.48 + 0.075 * Math.max(0, x) ** 2;
export const trackYaw = (x) => -Math.atan(0.15 * Math.max(0, x));

// Build a solid ribbon with a shallow vertical edge and a level walking surface.
export function ribbon(start, end, inner, outer, height, depth) {
  const shape = new THREE.Shape();
  const segments = 64;
  for (let i = 0; i <= segments; i++) {
    const x = start + (end - start) * i / segments;
    if (i === 0) shape.moveTo(x, -inner(x));
    else shape.lineTo(x, -inner(x));
  }
  for (let i = segments; i >= 0; i--) {
    const x = start + (end - start) * i / segments;
    shape.lineTo(x, -outer(x));
  }
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, height - depth, 0);
  return geometry;
}

// Footprints [x, z, width, depth, height] leave sight lines between the two landmark
// towers and the station.
export const blocks = [
  [-6.8,-2.2,1.5,1.7,3.5], [-6.2,-5.1,1.8,1.6,5.1],
  [-4.2,-5.8,1.6,1.45,4.3], [0.9,-5.8,1.45,1.4,6.4],
  [1.2,-2.5,1.35,1.5,3.2], [3.1,-3.4,1.4,1.6,4.8],
  [6.4,-3.4,1.45,1.65,3.3], [6.7,0,1.5,1.7,2.6],
];

export const treeSites = [
  ...[-7,-5.9,-3.6,2.2,4.4,6.6,7.5].map((x) => [x, farBank(x) - 0.55]),
  ...[-1.9,0,1.3].map((x) => [x, nearBank(x) + 0.65]),
  [-5.4, 8.3],   // on the lawn, so the Bean stays in the clear
  [7.3, nearBank(7.3) + 0.65],
];

// Paper lanterns hang on wires strung from lamp post to lamp post along both banks.
export const wires = [[0, 1], [1, 2], [3, 4]].map(([a, b]) => {
  const [ax, az] = lamps[a], [bx, bz] = lamps[b];
  const span = Math.hypot(bx - ax, bz - az);
  return { span, at: (t) => [ax + (bx - ax) * t, 2.3 - 0.09 * span * 4 * t * (1 - t) * 0.9, az + (bz - az) * t] };
});
export const lanterns = wires.flatMap(({ span, at }) => {
  const n = Math.round(span / 0.62);
  return Array.from({ length: n - 1 }, (_, i) => at((i + 1) / n));
});
