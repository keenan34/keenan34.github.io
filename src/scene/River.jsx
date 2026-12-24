import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { farBank, nearBank, lamps, ribbon } from "./riverfront.js";
import { baked, glsl } from "./finish.js";

const vertexShader = `
  varying vec3 world;
  void main() {
    world = (modelMatrix * vec4(position, 1.)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
  }
`;
// The view ray bends at the rippled surface and lands on a pebbled riverbed, so the bed
// swims as the water moves. Caustics (sunlight or lamplight focused by those ripples) are
// drawn on the bed, then the water's own green absorbs what comes back up.
const fragmentShader = `
  uniform float time, night;
  uniform vec2 lamps[5];
  uniform sampler2D baked;
  varying vec3 world;
  ${glsl}
  vec2 slope(vec2 p) {
    return .5 * vec2(3.1, 1.7) * cos(dot(p, vec2(3.1, 1.7)) + time * .9)
         + .22 * vec2(-1.9, 7.3) * cos(dot(p, vec2(-1.9, 7.3)) - time * 1.2)
         + .09 * vec2(12., 9.) * cos(dot(p, vec2(12., 9.)) + time * 1.9);
  }
  float caustic(vec2 uv, float t) {
    vec2 p = mod(uv * 6.2832, 6.2832) - 250., i = p;
    float c = 1.;
    for (int n = 0; n < 4; n++) {
      float s = t * (1. - 3.5 / float(n + 1));
      i = p + vec2(cos(s - i.x) + sin(s + i.y), sin(s - i.y) + cos(s + i.x));
      c += 1. / length(vec2(p.x / (sin(i.x + s) / .005), p.y / (cos(i.y + s) / .005)));
    }
    return min(pow(abs(1.17 - pow(c / 4., 1.4)), 8.), 1.6);
  }
  vec3 pebbles(vec2 p) {
    vec2 g = floor(p), f = fract(p);
    float near = 9., second = 9., tone = 0.;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 o = vec2(x, y), id = g + o;
      vec2 r = o + .15 + .7 * vec2(kHash(id), kHash(id + 31.)) - f;
      float d = dot(r, r);
      if (d < near) { second = near; near = d; tone = kHash(id + 7.); } else if (d < second) second = d;
    }
    float gap = smoothstep(.02, .22, sqrt(second) - sqrt(near));
    return mix(vec3(.3, .29, .24), vec3(.62, .56, .44), tone) * (.35 + .65 * gap);
  }
  void main() {
    vec2 p = world.xz;
    float drift = sin(p.x * 2.1 + p.y * 1.4 + time * .3);
    float wave = sin(p.y * 32. + drift * 3. + time) + 0.5 * sin(p.x * 3. - p.y * 41. - time * .8)
               + 0.6 * sin(p.x * 9. + time * 1.6);
    vec3 eye = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
    vec2 s = slope(p) * .075;
    vec3 n = normalize(vec3(-s.x, 1., -s.y));

    // Shallow over the stone edges, deeper mid-channel (same curve as riverfront.js).
    float mid = 3.35 + .055 * (p.x + 3.) * (p.x + 3.), wide = 2.1 + .18 * cos(p.x * .4);
    float t = clamp(abs(p.y - mid) / wide, 0., 1.);
    float depth = mix(.95, .16, t * t * t);
    vec3 ray = refract(-eye, n, 1. / 1.33);
    float path = depth / max(-ray.y, .3);
    vec2 bed = p + ray.xz * path;

    float day = max(0., 1. - night * 2.), dusk = max(0., 1. - abs(night - .5) * 2.);
    vec3 sun = vec3(1., .96, .86) * day + vec3(1., .52, .27) * .75 * dusk + vec3(.1, .14, .2) * max(0., night * 2. - 1.);
    float glow = kBaked(baked, bed).g;
    float web = caustic(bed * .34 + s, time * .55);
    vec3 lit = sun * (.55 + 1.9 * web) + vec3(1., .58, .24) * glow * night * (.35 + 2.2 * web);
    vec3 pass = exp(-path * vec3(2.7, .62, 1.25));
    vec3 body = mix(vec3(.02, .2, .14), vec3(.004, .062, .046), night);
    vec3 water = pebbles(bed * 5.) * lit * pass * .5 + body * (1. - pass.g * .55);

    // Sky at grazing angles, and the sun's glitter.
    float fresnel = .03 + .5 * pow(1. - max(dot(n, eye), 0.), 4.);
    water += mix(vec3(.55, .66, .74), vec3(.05, .07, .11), night) * fresnel;
    vec3 sunDir = normalize(mix(vec3(-10., 16., 8.), vec3(-16., 6., 6.), min(night * 2., 1.)));
    vec3 fine = normalize(n + vec3(.05 * wave, 0., .06 * wave));
    water += sun * pow(max(dot(fine, normalize(sunDir + eye)), 0.), 220.) * 1.3;

    vec2 sight = normalize(eye.xz);
    for (int i = 0; i < 5; i++) {
      vec2 d = p - lamps[i];
      float along = dot(d, sight);
      float crosswise = abs(dot(d, vec2(-sight.y,sight.x)) + .09 * wave);
      float shaft = exp(-crosswise * (7. - min(abs(along),3.))) * exp(-abs(along)*.8);
      float ripple = smoothstep(-.2,1.1,wave);
      water += vec3(1.0,.65,.26) * shaft * ripple * (.04 + 2.3 * night);
    }
    // White water where it wells in under the lock.
    float foam = smoothstep(7.2, 7.9, p.x);
    water = mix(water, vec3(.85,.92,.9) * (1. - .45 * night), foam * smoothstep(-.3, 1.2, wave) * .7);
    gl_FragColor = vec4(water, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export default function River({ paused, night }) {
  const material = useRef();
  const geometry = useMemo(() => ribbon(-8.3, 8.3, farBank, nearBank, -0.36, 0.015), []);
  const uniforms = useMemo(() => ({
    time: { value: 0 }, night: { value: night }, baked,
    lamps: { value: lamps.map(([x,z]) => new THREE.Vector2(x,z)) },
  }), []);
  useFrame((_, dt) => {
    material.current.uniforms.night.value = night;
    if (!paused) material.current.uniforms.time.value += Math.min(dt, 0.06);
  });
  // Trees, lamps and the bridge shade the water. Phones draw no shadows, so they skip it.
  const shadows = useThree((s) => s.gl.shadowMap.enabled);
  return <><mesh geometry={geometry}><shaderMaterial ref={material} uniforms={uniforms}
    vertexShader={vertexShader} fragmentShader={fragmentShader} transparent depthWrite={false} /></mesh>
    {shadows && <mesh geometry={geometry} position-y={0.004} receiveShadow renderOrder={1}>
      <shadowMaterial color="#03231d" opacity={0.42 - night * 0.2} depthWrite={false} />
    </mesh>}</>;
}
