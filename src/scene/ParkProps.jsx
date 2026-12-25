import { useMemo } from "react";
import CrownFountain from "./CrownFountain.jsx";
import WaterTower from "./WaterTower.jsx";
import { farBank, nearBank, ribbon } from "./riverfront.js";
import { ground } from "./finish.js";

// Millennium Park and Michigan Avenue details that fill the block's open ground:
// the Crown Fountain lawn on the front plaza, the Water Tower in the back corner,
// and green verges along the river.
const GRASS = "#3b5a35";

function Strip({ start, end, inner, outer, y, color }) {
  const geometry = useMemo(() => ribbon(start, end, inner, outer, y, 0.03), [start, end, inner, outer, y]);
  return <mesh geometry={geometry} material={ground(color, "grass")} receiveShadow />;
}

function Bench({ position, yaw = 0 }) {
  return <group position={position} rotation-y={yaw}>
    <mesh position={[0, 0.12, 0]} castShadow><boxGeometry args={[0.6, 0.04, 0.18]} /><meshStandardMaterial color="#6b4a32" /></mesh>
    <mesh position={[0, 0.22, -0.08]}><boxGeometry args={[0.6, 0.16, 0.03]} /><meshStandardMaterial color="#6b4a32" /></mesh>
    {[-0.24, 0.24].map((x) => (
      <mesh key={x} position={[x, 0.06, 0]}><boxGeometry args={[0.04, 0.12, 0.16]} /><meshStandardMaterial color="#2b2f33" /></mesh>
    ))}
  </group>;
}

export default function ParkProps() {
  // The lawn fills the open plaza in front of the river, leaving a path to the Bean.
  const lawnInner = (x) => nearBank(x) + 0.95;
  const lawnOuter = () => 12.1;
  return <group>
    <Strip start={-7.8} end={0.6} inner={lawnInner} outer={lawnOuter} y={0.145} color={GRASS} />
    {/* Grass verges: near bank by the river, planters along the far bank's top step. */}
    <Strip start={-8} end={1.2} inner={(x) => nearBank(x) + 0.42} outer={(x) => nearBank(x) + 0.7} y={0.145} color={GRASS} />
    <Strip start={-8} end={7.6} inner={(x) => farBank(x) - 0.62} outer={(x) => farBank(x) - 0.42} y={0.115} color="#3f5f39" />
    <CrownFountain position={[-3.6, 0.15, 10.9]} />
    <Bench position={[-6.4, 0.15, 11.8]} />
    <Bench position={[-0.9, 0.15, 11.8]} />
    <Bench position={[-6.6, 0.15, 8.6]} yaw={Math.PI} />
    <WaterTower position={[7.0, 0.1, -7.1]} />
  </group>;
}
