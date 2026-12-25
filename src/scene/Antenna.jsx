import Glow from "./Glow.jsx";

// A white rooftop antenna with a red aircraft light on top.
export default function Antenna({ position, height, radius = 0.06 }) {
  return (
    <group position={position}>
      <mesh position={[0, height / 2, 0]}>
        <cylinderGeometry args={[radius * 0.6, radius, height, 8]} />
        <meshStandardMaterial color="#e5e7eb" metalness={0.4} roughness={0.4} />
      </mesh>
      <mesh position={[0, height + 0.04, 0]}>
        <sphereGeometry args={[radius * 1.17, 10, 10]} />
        <meshStandardMaterial color="#ef3340" emissive="#ef3340" emissiveIntensity={5} toneMapped={false} />
      </mesh>
      <Glow position={[0, height + 0.04, 0]} color="#ff3b4a" size={0.75} />
    </group>
  );
}
