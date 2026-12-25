import { CubeCamera } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { beanPosition } from "./riverfront.js";
import { useMemo } from "react";
import * as THREE from "three";
import Hotspot from "./Hotspot.jsx";
import { ground } from "./finish.js";

const point = (on) => (document.body.style.cursor = on ? "pointer" : "");

// A miniature Cloud Gate: a squashed chrome blob with the arch ("omphalos") pressed
// into its underside, sitting on a little granite plaza.
function useBeanGeometry() {
  return useMemo(() => {
    const g = new THREE.SphereGeometry(1, 64, 32);
    const p = g.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      // Kidney-ish footprint: wider in x, a little pinched in the middle.
      v.x *= 1.55;
      v.z *= 0.95 - 0.12 * Math.exp(-(v.x * v.x) * 1.2);
      const underside = Math.max(0, -v.y);
      v.y *= 0.85;
      // Push the underside up into an arch near the middle.
      v.y += 1.22 * underside ** 2 * Math.exp(-(v.x ** 2) * 2.6);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
  }, []);
}

// The sky the chrome reflects, from straight down to straight up. A flat color leaves
// polished steel looking like plastic; a dark ground line and a bright horizon give it shape.
const DAY = [[0, "#4d5358"], [0.44, "#5b6166"], [0.495, "#39424b"], [0.505, "#e6ebec"], [0.56, "#b7cddd"], [0.68, "#86aac8"], [1, "#4f7ca6"]];
const DUSK = [[0, "#1c1a20"], [0.44, "#2a2429"], [0.495, "#1a1619"], [0.505, "#e08a5c"], [0.58, "#8f6a7c"], [0.72, "#3f4a70"], [1, "#17243a"]];
const NIGHT = [[0, "#0b0e14"], [0.44, "#11151d"], [0.495, "#0a0d13"], [0.505, "#8a6548"], [0.6, "#2c3a55"], [1, "#0a1122"]];
function skyTexture(night) {
  const [from, to, mix] = night < 0.5 ? [DAY, DUSK, night * 2] : [DUSK, NIGHT, night * 2 - 1];
  const H = 128, data = new Uint8Array(H * 4), a = new THREE.Color(), b = new THREE.Color();
  const at = (stops, t, out) => {
    const i = Math.max(1, stops.findIndex(([s]) => s >= t)), [s0, c0] = stops[i - 1], [s1, c1] = stops[i];
    return out.set(c0).lerp(b.clone().set(c1), (t - s0) / (s1 - s0));
  };
  for (let j = 0; j < H; j++) {
    const t = j / (H - 1);
    const c = at(from, t, a).clone().lerp(at(to, t, a), mix).convertLinearToSRGB();
    data.set([c.r * 255, c.g * 255, c.b * 255, 255], j * 4);
  }
  const texture = new THREE.DataTexture(data, 1, H);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export default function Bean({ onOpen, night }) {
  const geometry = useBeanGeometry();
  const reflectionSky = useMemo(() => skyTexture(night), [night]);
  // Live reflections redraw the whole city into a cube map, which needs a second copy of
  // every shader. Browsers that can't compile shaders in the background (Firefox) stall
  // on that for seconds, so there the Bean reflects the scene's studio lighting instead.
  const live = useThree((s) => s.gl.extensions.has("KHR_parallel_shader_compile"));
  const chrome = (reflection) => (
    <mesh geometry={geometry} castShadow position={live ? undefined : [0, 0.74, 0]}>
      <meshStandardMaterial color="#f1f5f9" metalness={1} roughness={0.05} envMap={reflection} envMapIntensity={1.1} />
    </mesh>
  );
  return (
    <>
    {/* The plaza stays put while the Bean grows on hover, so it never reaches the tree. */}
    <mesh receiveShadow material={ground("#a39d8f")} position={[beanPosition[0], beanPosition[1] + 0.055, beanPosition[2]]}
      onClick={(e) => { e.stopPropagation(); point(false); onOpen(); }}
      onPointerOver={(e) => { e.stopPropagation(); point(true); }}
      onPointerOut={() => point(false)}>
      <cylinderGeometry args={[1.61, 1.66, 0.12, 64]} />
    </mesh>
    <Hotspot id="about" labelOffset={[0, 2.6, 0]} onOpen={onOpen} position={beanPosition}>
      {live ? (
        <CubeCamera frames={1} resolution={256} position={[0, 0.74, 0]} envMap={reflectionSky}>
          {chrome}
        </CubeCamera>
      ) : chrome(null)}
    </Hotspot>
    </>
  );
}
