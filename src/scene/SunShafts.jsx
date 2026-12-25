import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { phaseWeights } from "./timeOfDay.js";

// Sunlight caught in the air between the towers. Each shaft is one soft strip that lies
// along the sun's direction and turns to face the camera; buildings in front hide it.
// Only around dusk: against the clear daytime sky the strips would read as smudges.
const SHAFTS = [[2.1, -1.2, 0.5], [5.2, 1.4, 0.8], [0.6, 3.4, 0.35], [6.4, 5.8, 0.55], [2.6, 7.2, 0.9], [-1.4, 9.6, 0.4]];

const GOLD = new THREE.Color("#ffd9a0");

const vertexShader = `
  attribute vec3 shaft;
  uniform vec3 sun;
  varying vec2 at; varying float id;
  void main() {
    vec3 toCamera = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
    vec3 side = normalize(cross(sun, toCamera));
    at = uv; id = shaft.x;
    vec3 p = vec3(shaft.x, 0., shaft.y) + sun * uv.y * 9. + side * position.x * shaft.z * (1. + uv.y * .5);
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  }`;
const fragmentShader = `
  uniform float time, strength; uniform vec3 tint;
  varying vec2 at; varying float id;
  void main() {
    float x = at.x * 2. - 1.;
    float across = (1. - x * x); across *= across;
    float along = smoothstep(0., .18, at.y) * (1. - smoothstep(.3, 1., at.y));
    float dust = .75 + .25 * sin(x * 7. + id * 9. + time * .25) * sin(at.y * 9. - time * .18 + id);
    gl_FragColor = vec4(tint * across * along * dust * strength, 1.);
  }`;

export default function SunShafts({ night, sunPos, color, paused }) {
  const w = phaseWeights(night);
  const strength = 0.26 * w.dusk;
  const mesh = useRef();
  const [geometry, uniforms] = useMemo(() => {
    const plane = new THREE.PlaneGeometry(2, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.index = plane.index;
    g.attributes = { ...plane.attributes, shaft: new THREE.InstancedBufferAttribute(new Float32Array(SHAFTS.flat()), 3) };
    g.instanceCount = SHAFTS.length;
    return [g, { time: { value: 0 }, strength: { value: 0 }, tint: { value: new THREE.Color() }, sun: { value: new THREE.Vector3() } }];
  }, []);
  useFrame((_, dt) => {
    const u = mesh.current.material.uniforms;
    if (!paused) u.time.value += Math.min(dt, 0.06);
    u.strength.value = strength;
    u.tint.value.set(color).lerp(GOLD, 0.45);
    u.sun.value.set(...sunPos).normalize();
  });
  return <mesh ref={mesh} geometry={geometry} frustumCulled={false} renderOrder={4} visible={strength > 0.004} raycast={() => null}>
    <shaderMaterial uniforms={uniforms} vertexShader={vertexShader} fragmentShader={fragmentShader}
      transparent depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} />
  </mesh>;
}
