import { useMemo } from "react";
import * as THREE from "three";
import { lamps, lanterns, wires } from "./riverfront.js";
import { finish, nightU } from "./finish.js";

// Paper lanterns strung along the riverwalk. The paper is translucent: brightest where
// you look straight through to the flame, dimmer at the rim, banded by its bamboo ribs.
// Their light on petals, paving and water is baked (see finish.js), not real lights.
const PAPER = ["#ffe9c9", "#ffd9a8", "#ffc9b8"];

const paper = () => finish(new THREE.MeshStandardMaterial({ roughness: 0.8 }), "paper", {
  vertexHead: "varying float vRib;",
  vertex: "vRib = position.y;",
  head: "varying float vRib;",
  map_fragment: "float kRib = .5 + .5 * cos(vRib * 62.); diffuseColor.rgb *= .72 + .28 * kRib;",
  emissivemap_fragment: `
    float kThrough = saturate(dot(normal, normalize(vViewPosition)));
    totalEmissiveRadiance += diffuseColor.rgb * mix(vec3(1., .2, .04), vec3(1., .52, .17), kThrough) * (.3 + 1.1 * kThrough * kThrough) * (.1 + 1.15 * uNight);`,
});

function strings() {
  const g = new THREE.SphereGeometry(0.115, 14, 10);
  g.scale(1, 0.86, 1);
  const bulbs = new THREE.InstancedMesh(g, paper(), lanterns.length);
  const m = new THREE.Matrix4(), c = new THREE.Color();
  lanterns.forEach(([x, y, z], i) => {
    bulbs.setMatrixAt(i, m.makeTranslation(x, y - 0.13, z));
    bulbs.setColorAt(i, c.set(PAPER[i % PAPER.length]));
  });
  bulbs.computeBoundingSphere();
  const line = [];
  for (const { at } of wires) for (let i = 0; i < 20; i++) line.push(...at(i / 20), ...at((i + 1) / 20));
  const wire = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(line, 3)),
    new THREE.LineBasicMaterial({ color: "#2a2522" }),
  );
  return [bulbs, wire];
}

// Lamplight hanging in the damp air under each post: a soft cone, thickest in the middle.
function cones() {
  const g = new THREE.CylinderGeometry(0.1, 1.15, 2.35, 28, 1, true);
  const material = new THREE.ShaderMaterial({
    uniforms: { night: nightU },
    vertexShader: `
      varying vec3 n; varying float h;
      void main() {
        n = normalize(normalMatrix * normal); h = uv.y;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float night; varying vec3 n; varying float h;
      void main() {
        float a = pow(abs(normalize(n).z), 2.5) * pow(h, 1.6) * .2 * smoothstep(.2, .7, night);
        gl_FragColor = vec4(vec3(1., .68, .34) * a, 1.);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide,
  });
  const mesh = new THREE.InstancedMesh(g, material, lamps.length);
  lamps.forEach(([x, z], i) => mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 1.32, z)));
  mesh.computeBoundingSphere();
  mesh.renderOrder = 3;
  return mesh;
}

export default function Lanterns() {
  const objects = useMemo(() => [...strings(), cones()], []);
  return objects.map((o) => <primitive key={o.uuid} object={o} />);
}
