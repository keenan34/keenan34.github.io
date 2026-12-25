import { useMemo } from "react";
import * as THREE from "three";
import RiverwalkTrees from "./RiverwalkTrees.jsx";
import { blocks } from "./riverfront.js";
import { finish } from "./finish.js";
import { buildShopfronts } from "./shopfronts.js";

// The side-street buildings come from a small shape grammar. Every lot starts as one box,
// and rules keep splitting it (lot → base + shaft, shaft → tier + setback, top → crown)
// until only simple parts are left. All the parts are drawn as instances of one box and
// one water tank, so eight buildings cost a couple of draw calls.
const STONE = ["#a49a81", "#8a6f62", "#8f9088", "#77827f", "#b3a78f", "#7f6157"];
const SOLID = 0, PUNCHED = 1, PIERS = 2, RIBBON = 3, SHOPS = 4;

// How each style frames its windows, as shares of one bay and one floor: the glass
// half-width and half-height, then how far the piers and floor bands stand off the glass.
// The camera sees the side walls at a steep angle, so deeper piers would hide the windows.
const FRAMES = {
  [PUNCHED]: [0.34, 0.35, 0.018, 0.022],
  [PIERS]: [0.35, 0.43, 0.022, 0.014],
  [RIBBON]: [0.46, 0.29, 0.01, 0.024],
};

const rules = {
  lot(s) {
    const base = 0.42;
    return [
      { ...s, rule: "part", h: base, look: SHOPS, floor: base, bay: 0.36 },
      { ...s, rule: "band", y: s.y + base, h: 0.05, out: 0.05 },
      { ...s, rule: "shaft", y: s.y + base, h: s.h - base, tier: 0 },
    ];
  },
  shaft(s, random) {
    // Tall shafts step back, the way Chicago's 1923 zoning shaped its towers.
    const steps = s.h > 2.1 && s.tier < 2 && random() < 0.8 - s.tier * 0.35;
    if (!steps) return [{ ...s, rule: "tier" }, { ...s, rule: "band", y: s.y + s.h, h: 0.09, out: 0.07 }, { ...s, rule: "crown", y: s.y + s.h + 0.09 }];
    const h = s.h * (0.55 + random() * 0.15), k = 0.76 + random() * 0.08;
    return [
      { ...s, rule: "tier", h },
      { ...s, rule: "band", y: s.y + h, h: 0.07, out: 0.05 },
      { ...s, rule: "shaft", y: s.y + h, h: s.h - h, w: s.w * k, d: s.d * k, tier: s.tier + 1 },
    ];
  },
  tier(s) {
    // Solid corner piers frame each run of windows.
    const p = 0.11, corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    return [{ ...s, rule: "part" }, { ...s, rule: "frame" }, ...corners.map(([i, j]) => ({
      ...s, rule: "part", look: SOLID, x: s.x + i * (s.w - p) / 2, z: s.z + j * (s.d - p) / 2, w: p + 0.054, d: p + 0.054,
    }))];
  },
  frame(s) {
    // Real piers and floor bands, so the glass sits back in its openings. Each one runs
    // straight through the building and frames both of the walls it reaches.
    const [gw, gh, pierOut, bandOut] = FRAMES[s.look];
    const count = (size, step) => Math.max(1, Math.floor(size / step + 0.5));
    const lines = (n) => Array.from({ length: n + 1 }, (_, i) => i / n - 0.5);
    const nx = count(s.w, s.bay), nz = count(s.d, s.bay), nf = count(s.h, s.floor);
    const stone = { ...s, rule: "part", look: SOLID, trim: true };
    return [
      ...lines(nx).slice(1, -1).map((t) => ({ ...stone, x: s.x + t * s.w, w: (1 - 2 * gw) * s.w / nx, d: s.d + 2 * pierOut })),
      ...lines(nz).slice(1, -1).map((t) => ({ ...stone, z: s.z + t * s.d, d: (1 - 2 * gw) * s.d / nz, w: s.w + 2 * pierOut })),
      ...lines(nf).slice(1, -1).map((t) => {
        const h = (1 - 2 * gh) * s.h / nf;
        return { ...stone, y: s.y + (t + 0.5) * s.h - h / 2, h, w: s.w + 2 * bandOut, d: s.d + 2 * bandOut };
      }),
    ];
  },
  band: (s) => [{ ...s, rule: "part", look: SOLID, w: s.w + s.out + 0.03, d: s.d + s.out + 0.03 }],
  crown(s, random) {
    const roof = { ...s, rule: "part", look: SOLID, h: 0.16, w: s.w * 0.55, d: s.d * 0.5, x: s.x - s.w * 0.1 };
    if (random() < 0.55) return [roof, { ...s, rule: "tank", x: s.x + s.w * 0.28, z: s.z + s.d * 0.22 }];
    return [roof, { ...roof, y: s.y + 0.16, h: 0.12, w: s.w * 0.3, d: s.d * 0.3 }];
  },
};

function derive() {
  let seed = 5;
  const random = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const parts = [], tanks = [];
  blocks.forEach(([x, z, w, d, h], i) => {
    const todo = [{ rule: "lot", x, y: 0.1, z, w, d, h, seed: i * 17.3, color: STONE[i % STONE.length],
      look: [PUNCHED, PIERS, PUNCHED, RIBBON][i % 4], bay: 0.2 + random() * 0.06, floor: 0.27 + random() * 0.05 }];
    while (todo.length) {
      const s = todo.pop();
      if (s.rule === "part") parts.push(s);
      else if (s.rule === "tank") tanks.push(s);
      else todo.push(...rules[s.rule](s, random));
    }
  });
  return { parts, tanks };
}

// Stone, glass and lit rooms, worked out per pixel from each part's real size.
const facade = () => finish(new THREE.MeshStandardMaterial({ roughness: 0.88 }), "facade", {
  vertexHead: "attribute vec4 look; varying vec4 vLook; varying vec3 vBox, vSize, vSide;",
  vertex: `
    vSize = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
    vBox = position * vSize; vSide = normal; vLook = look;`,
  head: "varying vec4 vLook; varying vec3 vBox, vSize, vSide;",
  map_fragment: `
    vec2 kWall = abs(vSide.x) > .5 ? vec2(vBox.z, vSize.z) : vec2(vBox.x, vSize.x);
    vec2 kCount = max(vec2(1.), floor(vec2(kWall.y / vLook.y, vSize.y / vLook.z) + .5));
    vec2 kUv = vec2(kWall.x / kWall.y + .5, vBox.y / vSize.y + .5) * kCount;
    vec2 kCell = fract(kUv), kId = floor(kUv), kAa = min(fwidth(kUv), vec2(.45));
    vec2 kHalf = vLook.w < 1.5 ? vec2(.36, .37) : vLook.w < 2.5 ? vec2(.37, .45) : vLook.w < 3.5 ? vec2(.48, .31) : vec2(.42, .36);
    vec2 kIn = 1. - smoothstep(kHalf - kAa * .6, kHalf + kAa * .6, abs(kCell - .5));
    float kGlass = kIn.x * kIn.y * step(.5, vLook.w) * step(abs(vSide.y), .5);
    float kRoom = kHash(kId + floor(vLook.x) + vSide.xz * 7. + floor(kWorld.y * .01));
    float kGrain = kNoise(vec2(kWall.x, vBox.y) * 22. + vLook.x), kStain = kNoise(vec2(kWall.x * 5. + vLook.x, kWorld.y * .9));
    diffuseColor.rgb *= .8 + .2 * kGrain + .18 * kStain;
    // The head and jamb of each opening shade the glass set back behind them.
    float kReveal = smoothstep(kHalf.y, kHalf.y - .2, kCell.y - .5) * smoothstep(-kHalf.x, -kHalf.x + .14, kCell.x - .5);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.055, .08, .1) * (.5 + .5 * kReveal), kGlass);`,
  roughnessmap_fragment: "roughnessFactor = mix(roughnessFactor - .15 * kGrain, .14, kGlass);",
  metalnessmap_fragment: "metalnessFactor = mix(0., .55, kGlass);",
  normal_fragment_maps: `
    // Rounds the last few hundredths of every corner, so stone edges catch the light.
    vec3 kEdge = smoothstep(vSize * .5 - min(vec3(.02), vSize * .3), vSize * .5, abs(vBox)) * (1. - abs(vSide));
    normal = normalize((viewMatrix * vec4(normalize(vSide + sign(vBox) * kEdge * .75), 0.)).xyz);
    normal = kBump(normal, .004 * kGrain * (1. - kGlass) - .014 * kGlass);`,
  emissivemap_fragment: `
    float kLit = vLook.w > 3.5 ? 1. : step(.36, kRoom);
    vec3 kLamp = mix(vec3(1., .42, .12), vec3(1., .68, .34), fract(kRoom * 7.3));
    totalEmissiveRadiance += kLamp * kGlass * kLit * (.35 + .65 * kReveal) * (.55 + .6 * fract(kRoom * 13.7)) * (.04 + .95 * uNight);`,
  aomap_fragment: `
    float kOpen = mix(.42, 1., smoothstep(.05, 1.5, kWorld.y));
    reflectedLight.indirectDiffuse *= kOpen;
    reflectedLight.directDiffuse *= mix(1., kOpen, .3);`,
});

// A rooftop wooden water tank: barrel, cone and legs in one outline.
const tankGeometry = () => new THREE.LatheGeometry(
  [[0, 0.44], [0.15, 0.33], [0.13, 0.33], [0.13, 0.1], [0.03, 0.1], [0.03, 0]].map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 10);

function build() {
  const { parts, tanks } = derive();
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  geometry.setAttribute("look", new THREE.InstancedBufferAttribute(new Float32Array(parts.flatMap((s) => [s.seed, s.bay, s.floor, s.look])), 4));
  const walls = new THREE.InstancedMesh(geometry, facade(), parts.length);
  const barrels = new THREE.InstancedMesh(tankGeometry(), new THREE.MeshStandardMaterial({ color: "#6d5644", roughness: 0.95 }), tanks.length);
  const m = new THREE.Matrix4(), c = new THREE.Color();
  parts.forEach((s, i) => {
    walls.setMatrixAt(i, m.makeScale(s.w, s.h, s.d).setPosition(s.x, s.y + s.h / 2, s.z));
    walls.setColorAt(i, c.set(s.color).multiplyScalar(s.look === SOLID && !s.trim ? 1.12 : 1));
  });
  tanks.forEach((s, i) => barrels.setMatrixAt(i, m.makeTranslation(s.x, s.y, s.z)));
  for (const mesh of [walls, barrels]) { mesh.castShadow = mesh.receiveShadow = true; mesh.computeBoundingSphere(); }
  return [walls, barrels, buildShopfronts(STONE)];
}

export default function RiverfrontBlocks() {
  const [walls, tanks, shops] = useMemo(build, []);
  return <><primitive object={walls} /><primitive object={tanks} /><primitive object={shops} /><RiverwalkTrees /></>;
}
