import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { useEffect, useRef, useState } from "react";
import CameraRig from "./CameraRig.jsx";
import RiverfrontBlocks from "./RiverfrontBlocks.jsx";
import Weather from "./Weather.jsx";
import SkyWorld from "./SkyWorld.jsx";
import { maxDpr, mobile, parallelCompile } from "./device.js";
import CityGrid from "./CityGrid.jsx";
import DistantSkyline from "./DistantSkyline.jsx";

import { useTimeOfDay } from "./timeOfDay.js";
import { perf } from "./perf.js";
import { nightU } from "./finish.js";
import SunShafts from "./SunShafts.jsx";

// ?perf&noshadows turns shadows off, to measure what they cost a slow-compiling browser.
const noShadowTest = new URLSearchParams(location.search).has("noshadows");

perf("3D code loaded");
import * as THREE from "three";

// Light rigs for the three looks; the scene blends day → dusk → night.
const RIGS = {
  day:   { sky: "#f3f0ea", ground: "#8a8278", hemi: 1.45, amb: 0.3, sun: "#fff1dc", sunI: 4.4, sunPos: [-10, 16, 8], rim: "#f0efea", rimI: 0.6 },
  dusk:  { sky: "#8a9db9", ground: "#3c2232", hemi: 1.05, amb: 0.2, sun: "#ff8a4a", sunI: 4.6, sunPos: [-16, 6, 6],  rim: "#a5c8da", rimI: 0.9 },
  night: { sky: "#6b7bb5", ground: "#2a1830", hemi: 0.48, amb: 0.09, sun: "#ff9a5a", sunI: 1.0, sunPos: [-14, 10, 6], rim: "#9fc8dc", rimI: 0.8 },
};
// Daytime reflections and shade are neutral; the cool tint fades in by dusk.
const cool = (day, dusk, night) => "#" + new THREE.Color(day).lerp(new THREE.Color(dusk), Math.min(1, night * 2)).getHexString();
const c = new THREE.Color();
function rig(night) {
  const [a, b, t] = night < 0.5 ? [RIGS.day, RIGS.dusk, night * 2] : [RIGS.dusk, RIGS.night, (night - 0.5) * 2];
  const col = (k) => "#" + c.set(a[k]).lerp(new THREE.Color(b[k]), t).getHexString();
  const num = (k) => a[k] + (b[k] - a[k]) * t;
  return {
    sky: col("sky"), ground: col("ground"), hemi: num("hemi"), amb: num("amb"),
    sun: col("sun"), sunI: num("sunI"), sunPos: a.sunPos.map((v, i) => v + (b.sunPos[i] - v) * t),
    rim: col("rim"), rimI: num("rimI"),
  };
}
import Island from "./Island.jsx";
import Tower from "./Tower.jsx";
import LTrain from "./LTrain.jsx";
import Bean from "./Bean.jsx";

import ChicagoProps from "./ChicagoProps.jsx";
import ParkProps from "./ParkProps.jsx";
import { LabelProjector } from "./LabelProjector.jsx";

// Compiles every shader before the first frame without blocking the page (in parallel
// where the browser supports it), including the variants the Bean's CubeCamera draws
// into its render target. Browsers without parallel compiling (Firefox) skip the Bean's
// live reflection, so they skip those variants too.
function precompile({ gl, scene, camera }) {
  // three's per-shader error check forces each compile to finish synchronously.
  gl.debug.checkShaderErrors = import.meta.env.DEV;
  const onScreen = gl.compileAsync(scene, camera);
  let offScreen;
  if (gl.extensions.has("KHR_parallel_shader_compile")) {
    const target = new THREE.WebGLRenderTarget(1, 1);
    gl.setRenderTarget(target);
    offScreen = gl.compileAsync(scene, camera);
    gl.setRenderTarget(null);
    target.dispose();
  }
  // Never leave the scene hidden: show it after 3 s even if a compile hasn't reported back.
  const timeout = new Promise((resolve) => setTimeout(() => resolve("timeout"), 3000));
  perf("canvas created", `${gl.getContext().getParameter(gl.getContext().VERSION)}, parallel compile ${gl.extensions.has("KHR_parallel_shader_compile") ? "yes" : "no"}, pixel ratio ${gl.getPixelRatio()}, shadows ${gl.shadowMap.enabled ? "on" : "off"}`);
  return Promise.race([Promise.all([onScreen, offScreen]), timeout])
    .then((r) => perf(r === "timeout" ? "shaders: gave up waiting after 3 s" : "shaders compiled"))
    .catch(() => {});
}

// Reports the first frame and how smooth the first 60 frames were.
function FrameTimer() {
  const n = useRef(0);
  const start = useRef(0);
  useFrame(({ gl }) => {
    n.current++;
    // useFrame runs before each draw, so frame 2 starting means frame 1 is on screen.
    if (n.current === 1) perf("first frame started");
    if (n.current === 2) { perf("first frame on screen", `${gl.info.programs.length} shader programs`); start.current = performance.now(); }
    if (n.current === 62) perf("frame rate after that", `${Math.round(60000 / (performance.now() - start.current))} fps`);
  });
  return null;
}

// The diorama settles in once its shaders are ready: it fades up while easing down and
// out from a slightly closer, higher view, like a model set onto a table. It never starts
// before the name has had a moment on its own, and labels wait for it to land.
function useArrival(stage, ready, onReveal, onArrived) {
  useEffect(() => {
    if (!ready || !stage.current) return;
    let motion;
    let live = true;
    // The first frame after "ready" is where a browser without background shader
    // compiling (Firefox) freezes to build them. Two animation frames later that frame
    // is on screen, so the settle-in plays over a real picture instead of popping in.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (!live || !stage.current) return;
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      motion = stage.current.animate(
        [{ opacity: 0, transform: "translateY(-14px) scale(1.04)" }, { opacity: 1, transform: "none" }],
        { duration: still ? 0 : 2000, delay: still ? 0 : Math.max(0, 750 - performance.now()), easing: "cubic-bezier(.22, .61, .36, 1)", fill: "forwards" },
      );
      onReveal?.();
      // Settle on plain styles and drop the animation, so the browser stops holding the
      // full-screen canvas on its own compositing layer.
      motion.finished.then(() => {
        stage.current.style.opacity = "1";
        motion.cancel();
        onArrived?.();
      }).catch(() => {});
    }));
    return () => { live = false; motion?.cancel(); };
  }, [ready]);
}

export default function Scene({ view, onOpen, onClose, paused, onReveal, onArrived }) {
  const night = useTimeOfDay();
  const L = rig(night);
  nightU.value = night;
  // Nothing renders until the shaders are ready; then the scene fades in.
  const [ready, setReady] = useState(false);
  const stage = useRef();
  useArrival(stage, ready, onReveal, onArrived);
  // Phones draw their first frames at 1x, then switch to full resolution.
  const [sharp, setSharp] = useState(!mobile);
  useEffect(() => {
    if (!ready || sharp) return;
    const id = setTimeout(() => setSharp(true), 400);
    return () => clearTimeout(id);
  }, [ready, sharp]);
  // A click on empty space goes back to the overview, but not the end of a drag.
  const down = useRef([0, 0]);
  const missed = (e) => {
    const [x, y] = down.current;
    if (view && Math.hypot(e.clientX - x, e.clientY - y) < 6) onClose();
  };

  return (
    <div ref={stage} className="absolute inset-0" style={{ opacity: 0 }}>
    <Canvas
      // Orthographic from the first frame, so the camera controls bind to this camera.
      // Name the shadow type three supports. The default asks for a retired one, and three
      // then swaps it on the first frame and recompiles every shader.
      shadows={!mobile && parallelCompile && !noShadowTest && "percentage"}
      orthographic
      camera={{ position: [20, 18, 20], zoom: 35, near: 0.1, far: 400 }}
      onPointerDown={(e) => (down.current = [e.clientX, e.clientY])}
      onPointerMissed={missed}
      className="!absolute inset-0"
      // Match Retina phone displays so fine geometry isn't enlarged from a low-res buffer.
      dpr={sharp ? [1, maxDpr] : 1}
      frameloop={!ready ? "never" : paused ? "demand" : "always"}
      onCreated={(state) => precompile(state).then(() => setReady(true))}
      gl={{ toneMapping: THREE.CustomToneMapping, antialias: true, alpha: true, powerPreference: "high-performance" }}
      role="img"
      aria-label="A 3D model of the Chicago riverfront. The Explore buttons open its landmarks."
    >
      <CameraRig view={view} />
      <SkyWorld night={night} sunPos={L.sunPos} />

      {/* Dusk: cool sky fill, warm low sun from one side, cyan rim from the other. */}
      <hemisphereLight key={L.sky + L.ground} args={[L.sky, L.ground, L.hemi]} />
      <ambientLight intensity={L.amb} />
      <directionalLight castShadow shadow-mapSize={[1024,1024]} shadow-camera-left={-16} shadow-camera-right={16} shadow-camera-top={16} shadow-camera-bottom={-16} shadow-normalBias={0.09} shadow-radius={4} position={L.sunPos} intensity={L.sunI} color={L.sun} />
      <directionalLight position={[10, 8, -12]} intensity={L.rimI} color={L.rim} />

      {/* Reflections for the chrome Bean, built from light panels so nothing is fetched. */}
      <Environment resolution={128} environmentIntensity={0.7 - night * 0.52}>
        <color attach="background" args={[cool("#54514d", "#3a4a78", night)]} />
        <Lightformer form="rect" intensity={3} color="#ffcb86" position={[-6, -1, 5]} scale={[12, 1.4, 1]} />
        <Lightformer form="rect" intensity={2.4} color={cool("#d2d2cd", "#a8cbd9", night)} position={[6, 3, -5]} scale={[12, 5, 1]} />
        <Lightformer form="rect" intensity={4} color="#ffffff" position={[0, 8, 0]} rotation-x={Math.PI / 2} scale={[10, 10, 1]} />
        <Lightformer form="ring" intensity={3} color="#fde68a" position={[5, 1, 5]} scale={3} />
      </Environment>

      <group>
          <Island paused={paused} night={night} />
          <RiverfrontBlocks />
          <Tower onOpen={() => onOpen("meet")} />
          <ParkProps />
          <ChicagoProps paused={paused} onAbout={() => onOpen("about")} />
          <Bean night={night} onOpen={() => onOpen("about")} />
          <LTrain paused={paused} docked={view === "projects"} onOpen={() => onOpen("projects")} />
      </group>

      <SunShafts night={night} sunPos={L.sunPos} color={L.sun} paused={paused} />
      <CityGrid paused={paused} />
      <DistantSkyline />
      <Weather paused={paused} />
      <LabelProjector />
      <FrameTimer />

    </Canvas>
    {/* Lens falloff: the corners dim a little so the block holds the eye. */}
    <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(120% 95% at 50% 48%, transparent 55%, rgb(4 8 16 / ${0.1 + 0.24 * Math.min(1, night * 2)}) 100%)` }} />
    </div>
  );
}
