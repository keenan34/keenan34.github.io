import { useMemo } from "react";
import * as THREE from "three";
import { SIDES, solid, structure, tiles } from "./structure.js";

// The 1869 Water Tower: a limestone castle with battlements, corner turrets and a slim
// octagonal shaft, lit by warm uplights after dark.
const STONE = tiles("#d9cfb4", 0.88, 0.16, [0.1625, 0.0875], 0.5), TRIM = solid("#e0d7bf", 0.85, 0, 0.14);
const LANCET = solid("#2a2c2b", 0.25), OAK = solid("#4c3423", 0.7), LAMP = solid("#ffcf94", 0.5, 0, 0.7);

function build() {
  const s = structure(), ground = new THREE.Vector3();
  s.box(0, 0.35, 0, 1.3, 0.7, 1.3, STONE);
  for (const wall of SIDES) {
    const put = (u, y, out, w, h, d, info) => s.onWall(ground, wall, u, y, out, w, h, d, info);
    put(0, 0.69, 0.655, 1.2, 0.03, 0.03, TRIM);
    for (let k = -3; k <= 3; k++) put(k * 0.155, 0.745, 0.615, 0.085, 0.09, 0.07, TRIM);
    for (const u of [-0.34, 0.34]) {
      put(u, 0.36, 0.651, 0.1, 0.3, 0.012, LANCET);
      put(u, 0.525, 0.66, 0.15, 0.03, 0.03, TRIM);
    }
    put(0, 0.2, 0.653, 0.22, 0.38, 0.02, OAK);
    put(0, 0.41, 0.663, 0.3, 0.04, 0.04, TRIM);
    // Narrow windows up the shaft, which leans in as it rises.
    for (const y of [1.0, 1.5]) put(0, y, 0.37 - 0.057 * (y - 0.7), 0.07, 0.26, 0.02, LANCET);
    for (const u of [-0.34, 0.34]) put(u, 0.03, 0.74, 0.08, 0.04, 0.08, LAMP);
  }
  for (const x of [-0.62, 0.62]) for (const z of [-0.62, 0.62]) {
    s.prism(x, 0, z, 0.12, 0.12, 1.1, STONE);
    s.prism(x, 1.1, z, 0.145, 0.145, 0.05, TRIM);
    s.prism(x, 1.15, z, 0.12, 0.004, 0.2, TRIM);
  }
  s.prism(0, 0.7, 0, 0.4, 0.32, 1.3, STONE);
  s.prism(0, 1.96, 0, 0.36, 0.36, 0.05, TRIM);
  for (let k = 0; k < 8; k++) {
    const a = (k + 0.5) * Math.PI / 4;
    s.box(Math.sin(a) * 0.3, 2.055, Math.cos(a) * 0.3, 0.07, 0.09, 0.07, TRIM);
  }
  s.prism(0, 2.0, 0, 0.26, 0.24, 0.18, STONE);
  s.prism(0, 2.18, 0, 0.23, 0.004, 0.36, TRIM);
  return s.mesh();
}

export default function WaterTower({ position }) {
  const tower = useMemo(build, []);
  return <primitive object={tower} position={position} />;
}
