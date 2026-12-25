import * as THREE from "three";
import { sky } from "./timeOfDay.js";
import { beanPosition, blocks, lamps, lanterns, treeSites } from "./riverfront.js";

// Shared finish for the block: color grade, soft shadows, procedural surfaces, and a
// small baked map of ambient occlusion and lantern light. Everything happens inside the
// normal draw, so there is no full-screen effects pass to pay for.

// ---------- Cinematic grade ----------
// Runs as the tone mapper: a gentle contrast curve, cool shadows and warm highlights.
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  "vec3 CustomToneMapping( vec3 color ) { return color; }",
  `vec3 CustomToneMapping( vec3 color ) {
    vec3 c = ACESFilmicToneMapping( color );
    float l = dot( c, vec3( .2126, .7152, .0722 ) );
    c = mix( vec3( l ), c, 1.08 );
    c = mix( c, c * c * ( 3. - 2. * c ), .22 );
    c *= mix( vec3( .95, 1., 1.09 ), vec3( 1. ), smoothstep( 0., .3, l ) );
    c *= mix( vec3( 1. ), vec3( 1.035, 1., .95 ), smoothstep( .25, .9, l ) );
    return clamp( c, 0., 1. );
  }`,
);

// ---------- Soft shadows ----------
// three filters shadows with 5 taps, which turns grainy once the edge is wide. Ten taps
// keep a wide penumbra smooth.
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(
  /shadow = \(\s*texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( 0, 5, phi \)[\s\S]*?\) \* 0\.2;/,
  `shadow = 0.;
  for ( int i = 0; i < 10; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 10, phi ) * radius, shadowCoord.z ) );
  shadow *= .1;`,
);

// ---------- Baked occlusion and lantern light ----------
// Seen from above: red is how open the ground is to the sky, green is lantern light.
export const AREA = [-8.3, -8.6, 16.6, 21.2];
const boxes = [
  ...blocks.map(([x, z, w, d]) => [x, z, w / 2, d / 2]),
  [-1.6, -3.4, 1.75, 1.75], [4.55, -5.2, 0.8, 0.8],
  [-5.05, 10.9, 0.18, 0.3], [-2.15, 10.9, 0.18, 0.3],
  [beanPosition[0], beanPosition[2], 1.1, 0.6],
];

export function lanternLight(x, y, z) {
  let sum = 0;
  for (const [lx, ly, lz] of lanterns) sum += 0.1 / (0.16 + (x - lx) ** 2 + (y - ly) ** 2 * 0.6 + (z - lz) ** 2);
  return Math.min(1, sum);
}

function bake() {
  const W = 96, H = 128, data = new Uint8Array(W * H * 4);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = AREA[0] + (i + 0.5) / W * AREA[2], z = AREA[1] + (j + 0.5) / H * AREA[3];
    let open = 1;
    for (const [bx, bz, w, d] of boxes) {
      const gap = Math.hypot(Math.max(0, Math.abs(x - bx) - w), Math.max(0, Math.abs(z - bz) - d));
      open *= 1 - 0.62 * Math.exp(-gap / 0.42);
    }
    for (const [tx, tz] of treeSites) open *= 1 - 0.3 * Math.exp(-((x - tx) ** 2 + (z - tz) ** 2) / 0.3);
    let glow = lanternLight(x, 0.9, z);
    for (const [lx, lz] of lamps) glow += 0.12 * Math.exp(-((x - lx) ** 2 + (z - lz) ** 2) / 0.9);
    data.set([open * 255, Math.min(1, glow) * 255, 0, 255], (j * W + i) * 4);
  }
  const t = new THREE.DataTexture(data, W, H);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
export const baked = { value: bake() };
export const nightU = { value: sky.night };

export const glsl = `
  float kHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float kNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(kHash(i), kHash(i + vec2(1, 0)), f.x), mix(kHash(i + vec2(0, 1)), kHash(i + vec2(1, 1)), f.x), f.y);
  }
  vec4 kBaked(sampler2D map, vec2 xz) { return texture2D(map, (xz - vec2(${AREA[0]}, ${AREA[1]})) / vec2(${AREA[2]}, ${AREA[3]})); }
`;

// Adds code after named chunks of a standard material, keeping three's lighting.
export function finish(material, key, { uniforms = {}, vertexHead = "", vertex = "", head = "", ...chunks }) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uNight: nightU, uBaked: baked }, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nvarying vec3 kWorld;\n${vertexHead}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vec4 kw = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          kw = instanceMatrix * kw;
        #endif
        kWorld = (modelMatrix * kw).xyz;
        ${vertex}`);
    let f = shader.fragmentShader.replace("#include <common>", `#include <common>
      uniform float uNight; uniform sampler2D uBaked; varying vec3 kWorld;
      ${glsl}
      vec3 kBump(vec3 n, float h) {
        vec3 dx = dFdx(vViewPosition), dy = dFdy(vViewPosition);
        vec3 r1 = cross(dy, n), r2 = cross(n, dx);
        float det = dot(dx, r1);
        return normalize(abs(det) * n + sign(det) * (dFdx(h) * r1 + dFdy(h) * r2));
      }
      ${head}`);
    for (const [chunk, code] of Object.entries(chunks)) f = f.replace(`#include <${chunk}>`, `#include <${chunk}>\n${code}`);
    shader.fragmentShader = f;
  };
  material.customProgramCacheKey = () => key;
  return material;
}

// ---------- Ground ----------
// Granite pavers or grass, computed from world position so nothing is downloaded.
const cache = {};
export function ground(color, kind = "stone") {
  return (cache[color + kind] ??= finish(new THREE.MeshStandardMaterial({ color, roughness: 0.92 }), "ground-" + kind, {
    map_fragment: kind === "stone" ? `
      // Pavers on top, long ashlar blocks where the stone turns down an edge.
      bool kTop = abs(normalize(cross(dFdx(kWorld), dFdy(kWorld))).y) > .5;
      vec2 kp = kTop ? kWorld.xz * vec2(2.3, 3.8) : vec2((kWorld.x + kWorld.z) * .75, kWorld.y * 3.9 + .1);
      vec2 kpx = min(fwidth(kp), vec2(.4));
      kp.x += .5 * mod(floor(kp.y), 2.);
      vec2 kf = abs(fract(kp) - .5);
      float kFar = smoothstep(.45, .12, max(kpx.x, kpx.y));
      float kJoint = max(smoothstep(.465 - kpx.x, .49, kf.x), smoothstep(.455 - kpx.y, .485, kf.y)) * kFar;
      float kTone = kHash(floor(kp)), kGrain = kNoise(kWorld.xz * 9.);
      diffuseColor.rgb *= .92 + .15 * kTone + .1 * kGrain - (kTop ? .2 : .1) * kJoint;` : `
      float kGrain = kNoise(kWorld.xz * 26.), kTone = kNoise(kWorld.xz * 1.7), kJoint = 0.;
      diffuseColor.rgb *= .68 + .38 * kGrain + .3 * kTone;`,
    roughnessmap_fragment: `roughnessFactor *= ${kind === "stone" ? ".66 + .3 * kTone + .15 * kJoint" : "1."};`,
    normal_fragment_maps: `normal = kBump(normal, ${kind === "stone" ? "kTop ? .004 * kGrain - .008 * kJoint : 0." : ".006 * kGrain"});`,
    emissivemap_fragment: `
      vec4 kb = kBaked(uBaked, kWorld.xz);
      totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .58, .25) * kb.g * uNight * 1.5;`,
    aomap_fragment: `
      reflectedLight.indirectDiffuse *= kb.r;
      reflectedLight.indirectSpecular *= kb.r;
      reflectedLight.directDiffuse *= mix(1., kb.r, .45);`,
  }));
}

// ---------- Soil ----------
// The cut side of the block: topsoil, clay, a sandy seam and gray subsoil, with rocks.
let soilMaterial;
export const soil = () => (soilMaterial ??= finish(new THREE.MeshStandardMaterial({ roughness: 1 }), "soil", {
  map_fragment: `
    vec2 kp = vec2(kWorld.x - kWorld.z, kWorld.y);
    float kGrain = kNoise(kp * 19.), kSoft = kNoise(kp * vec2(2.6, 3.4));
    float kDeep = -.66 - kp.y + .42 * (kNoise(kp * vec2(.55, .8)) - .5) + .12 * (kSoft - .5);
    vec3 kEarth = mix(vec3(.034, .019, .012), vec3(.125, .062, .032), smoothstep(.26, .36, kDeep));
    kEarth = mix(kEarth, vec3(.25, .15, .075), smoothstep(.84, .9, kDeep));
    kEarth = mix(kEarth, vec3(.085, .042, .024), smoothstep(1.0, 1.06, kDeep));
    kEarth = mix(kEarth, vec3(.07, .055, .045), smoothstep(1.5, 1.6, kDeep));
    kEarth *= .72 + .36 * kGrain + .24 * kSoft;
    // One rock at most in each cell, kept clear of the cell's edges.
    vec2 kq = kp * vec2(2.1, 2.7), kc = floor(kq), kd = fract(kq) - .5 - .34 * (vec2(kHash(kc), kHash(kc + 17.)) - .5);
    float kSize = .09 + .16 * kHash(kc + 41.), kDist = length(kd * vec2(1., 1.25)) + .05 * (kSoft - .5), kPx = fwidth(kq.x);
    float kRock = (1. - smoothstep(kSize - kPx, kSize + kPx, kDist)) * step(.62, kHash(kc + 5.)) * smoothstep(.2, .3, kDeep);
    kEarth = mix(kEarth, mix(vec3(.14, .125, .11), vec3(.27, .24, .2), kHash(kc + 29.)) * (.8 + .3 * kGrain), kRock);
    diffuseColor.rgb = kEarth;`,
  normal_fragment_maps: "normal = kBump(normal, .006 * kGrain + .03 * kRock * (1. - kDist / kSize));",
}));
