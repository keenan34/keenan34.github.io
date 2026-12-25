import { useMemo } from "react";
import * as THREE from "three";
import River from "./River.jsx";
import RiverBridge from "./RiverBridge.jsx";
import Streetlamp from "./Streetlamp.jsx";
import Lanterns from "./Lanterns.jsx";
import { ground, soil } from "./finish.js";
import { channel, farBank, halfWidth, lamps, nearBank, ribbon } from "./riverfront.js";

function Stone({ start, end, inner, outer, height, depth, color }) {
  const geometry = useMemo(() => ribbon(start, end, inner, outer, height, depth),
    [start, end, inner, outer, height, depth]);
  return <mesh geometry={geometry} material={ground(color)} receiveShadow />;
}

// A low stone wall with a coping, closing the river off where the block ends.
function RiverWall({ x }) {
  const from = farBank(x) - 0.35, reach = nearBank(x) + 0.35;
  // At the east end the bank runs into the corner, so the wall finishes the corner too.
  const to = reach > FRONT - 0.4 ? FRONT + 0.02 : reach;
  const z = (from + to) / 2, length = to - from;
  return <group position={[x, 0, z]}>
    <mesh position={[0, -0.26, 0]} material={ground("#7c818a")} castShadow receiveShadow><boxGeometry args={[0.28, 0.84, length]} /></mesh>
    <mesh position={[0, 0.185, 0]} material={ground("#8f939a")} castShadow receiveShadow><boxGeometry args={[0.36, 0.06, length + 0.04]} /></mesh>
  </group>;
}

const lowerStep = x => farBank(x) + 0.42;
const upperStep = x => farBank(x) + 0.22;

// The block is squared off, like the original diorama: straight front and back edges.
const BACK = -8.6, FRONT = 12.6, LEFT = -8.3, RIGHT = 8.3;
const back = () => BACK, front = () => FRONT;

export default function Island({ paused, night }) {
  const cx = (LEFT + RIGHT) / 2, cz = (BACK + FRONT) / 2, w = RIGHT - LEFT, d = FRONT - BACK;
  return (
    <group>
      <Stone start={LEFT} end={RIGHT} inner={back} outer={farBank} height={0.1} depth={0.76} color="#5f636b" />
      <Stone start={LEFT} end={RIGHT} inner={farBank} outer={lowerStep} height={-0.22} depth={0.42} color="#7c818a" />
      <Stone start={LEFT} end={RIGHT} inner={farBank} outer={upperStep} height={-0.06} depth={0.22} color="#7d838c" />
      <Stone start={LEFT} end={RIGHT} inner={nearBank} outer={front} height={0.13} depth={0.81} color="#7d838c" />
      {/* Soil and bedrock under everything. The soil sits just inside the stone, because
          faces in the same plane flicker through each other. */}
      <mesh position={[cx, -1.66, cz]} material={soil()} receiveShadow>
        <boxGeometry args={[w - 0.06, 2, d - 0.06]} />
      </mesh>
      <mesh position={[cx, -2.91, cz]}>
        <boxGeometry args={[w - 0.6, 0.5, d - 0.6]} />
        <meshStandardMaterial color="#2a1e1a" roughness={1} />
      </mesh>
      <RiverWall x={LEFT + 0.12} />
      <RiverWall x={RIGHT - 0.12} />
      <River paused={paused} night={night} />
      <group position={[-0.9, -0.06, channel(-0.9)]} scale={[1.12, 1.3, halfWidth(-0.9) / 0.83]}>
        <RiverBridge />
      </group>
      <Lanterns />
      {lamps.map(([x, z]) => <Streetlamp key={x} position={[x, 0.13, z]} />)}
    </group>
  );
}
