import { useMemo } from "react";
import * as THREE from "three";
import { treeSites } from "./riverfront.js";
import { finish, lanternLight } from "./finish.js";
import { mobile } from "./device.js";

// Crabapples in bloom along the riverwalk. Each tree is grown by space colonization:
// points scattered through the crown pull the nearest branch toward them and vanish once
// it arrives, so limbs fork and reach for open space the way real ones do.
const FORMS = 4;                       // distinct trees, turned and scaled per site
const BLOSSOMS = mobile ? 260 : 460;   // per tree
const STEP = 0.12, REACH = 0.85, ARRIVE = 0.19;

function seeded(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}

function growTree(random) {
  const pull = Array.from({ length: 150 }, () => {
    const a = random() * Math.PI * 2, v = random() * 2 - 1, r = 0.35 + 0.65 * Math.cbrt(random());
    const flat = r * Math.sqrt(1 - v * v) * 0.74;
    return new THREE.Vector3(Math.cos(a) * flat, 1.38 + v * r * 0.52, Math.sin(a) * flat);
  });
  const nodes = [{ p: new THREE.Vector3(), parent: -1 }];
  const lean = new THREE.Vector3((random() - 0.5) * 0.3, 1, (random() - 0.5) * 0.3).normalize();
  for (let i = 0; i < 6; i++) nodes.push({ p: nodes[i].p.clone().addScaledVector(lean, STEP), parent: i });
  for (let round = 0; round < 40 && pull.length; round++) {
    const wants = new Map();
    for (let i = pull.length - 1; i >= 0; i--) {
      let best = -1, near = REACH;
      for (let n = 5; n < nodes.length; n++) {
        const d = nodes[n].p.distanceTo(pull[i]);
        if (d < near) { near = d; best = n; }
      }
      if (best < 0) continue;
      if (near < ARRIVE) { pull.splice(i, 1); continue; }
      const dir = wants.get(best) ?? new THREE.Vector3();
      wants.set(best, dir.add(pull[i].clone().sub(nodes[best].p).normalize()));
    }
    if (!wants.size) break;
    for (const [n, dir] of wants) {
      // A little randomness keeps two evenly matched points from stalling a branch.
      dir.normalize().add(new THREE.Vector3(random() - 0.5, random() - 0.3, random() - 0.5).multiplyScalar(0.25)).normalize();
      nodes.push({ p: nodes[n].p.clone().addScaledVector(dir, STEP), parent: n });
    }
  }
  // Limbs thicken toward the trunk: a branch carries the cross-section of all it feeds.
  const area = new Float32Array(nodes.length);
  const forks = new Uint8Array(nodes.length);
  for (let i = nodes.length - 1; i > 0; i--) {
    if (!area[i]) area[i] = 0.007 ** 2.2;
    area[nodes[i].parent] += area[i];
    forks[nodes[i].parent]++;
  }
  nodes.forEach((n, i) => { n.r = Math.min(0.075, area[i] ** (1 / 2.2)); n.tip = forks[i] === 0; });
  return nodes;
}

const UP = new THREE.Vector3(0, 1, 0);

function build() {
  const random = seeded(9741);
  const forms = Array.from({ length: FORMS }, () => growTree(random));
  const wood = [], bloom = [], tint = [], glow = [];
  const o = new THREE.Object3D(), color = new THREE.Color(), dir = new THREE.Vector3(), at = new THREE.Vector3();
  treeSites.forEach(([x, z], site) => {
    const nodes = forms[site % FORMS];
    const place = new THREE.Matrix4().compose(
      new THREE.Vector3(x, 0.12, z),
      new THREE.Quaternion().setFromAxisAngle(UP, random() * Math.PI * 2),
      new THREE.Vector3().setScalar(0.86 + random() * 0.36),
    );
    for (let i = 1; i < nodes.length; i++) {
      const a = nodes[nodes[i].parent].p, b = nodes[i].p;
      dir.subVectors(b, a);
      o.position.lerpVectors(a, b, 0.5);
      o.scale.set(nodes[i].r, dir.length() * 1.12, nodes[i].r);
      o.quaternion.setFromUnitVectors(UP, dir.normalize());
      o.updateMatrix();
      wood.push(place.clone().multiply(o.matrix));
    }
    // Blossoms crowd the young wood, most of all at the tips.
    const twigs = nodes.flatMap((n, i) => (i < 8 || n.r > 0.03 ? [] : n.tip ? [n, n, n] : [n]));
    for (let k = 0; k < BLOSSOMS; k++) {
      const twig = twigs[Math.floor(random() * twigs.length)];
      o.position.copy(twig.p).add(new THREE.Vector3(random() - 0.5, random() - 0.4, random() - 0.5).multiplyScalar(0.26));
      o.rotation.set(random() * 2.4 - 1.2, random() * Math.PI * 2, random() * 2.4 - 1.2);
      o.scale.setScalar((0.045 + random() * 0.03) * (mobile ? 1.3 : 1));
      o.updateMatrix();
      const m = place.clone().multiply(o.matrix);
      bloom.push(m);
      const leaf = random() < 0.13;
      if (leaf) color.setHSL(0.24 + random() * 0.05, 0.36, 0.3 + random() * 0.1, THREE.SRGBColorSpace);
      else color.setHSL(0.935 + random() * 0.03, 0.45 + random() * 0.3, 0.74 + random() * 0.17, THREE.SRGBColorSpace);
      tint.push(color.r, color.g, color.b);
      at.setFromMatrixPosition(m);
      glow.push(lanternLight(at.x, at.y, at.z));
    }
  });
  return { wood, bloom, tint, glow };
}

// Five cupped petals, one triangle each.
function blossomGeometry() {
  const p = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2, s = 0.56;
    p.push(0, 0, 0, Math.cos(a + s), 0.4, Math.sin(a + s), Math.cos(a - s), 0.4, Math.sin(a - s));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}

// Petals pass light: whatever hits the far side of one glows through the near side.
const petal = () => finish(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.7 }), "petal", {
  vertexHead: "attribute float lantern; varying float vLantern;",
  vertex: "vLantern = lantern;",
  head: "varying float vLantern;",
  emissivemap_fragment: "totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .6, .32) * vLantern * uNight * 1.1;",
  lights_fragment_end: `
    #if NUM_DIR_LIGHTS > 0
      for (int i = 0; i < NUM_DIR_LIGHTS; i++)
        reflectedLight.directDiffuse += .55 * BRDF_Lambert(diffuseColor.rgb) * directionalLights[i].color * saturate(dot(-normal, directionalLights[i].direction));
    #endif`,
});

function instances(geometry, material, matrices) {
  const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
  matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.castShadow = true;
  mesh.computeBoundingSphere();
  return mesh;
}

export default function RiverwalkTrees() {
  const [wood, bloom] = useMemo(() => {
    const t = build();
    const wood = instances(new THREE.CylinderGeometry(0.85, 1, 1, 5, 1, true), new THREE.MeshStandardMaterial({ color: "#5d4a40", roughness: 1 }), t.wood);
    const geometry = blossomGeometry();
    geometry.setAttribute("lantern", new THREE.InstancedBufferAttribute(new Float32Array(t.glow), 1));
    const bloom = instances(geometry, petal(), t.bloom);
    bloom.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(t.tint), 3);
    bloom.receiveShadow = true;
    return [wood, bloom];
  }, []);
  return <><primitive object={wood} /><primitive object={bloom} /></>;
}
