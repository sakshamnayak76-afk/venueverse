import { Line } from '@react-three/drei'

// FIBA basketball court, 28 m × 15 m, centred on the origin with x along its length.
const L = 28
const W = 15
const LINE = '#f3efe6'
const y = 0.012

const arc = (cx: number, r: number, from: number, to: number, steps = 48) =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const t = from + ((to - from) * i) / steps
    return [cx + r * Math.cos(t), y, r * Math.sin(t)] as [number, number, number]
  })

export default function Court({ length = L, width = W }: { length?: number; width?: number }) {
  const hl = length / 2
  const hw = width / 2
  const keyLen = 5.8
  const keyHalf = 2.45
  const rim = 1.575 // basket centre from the baseline
  const three = 6.75
  const cornerZ = hw - 0.9
  const cornerX = Math.sqrt(three ** 2 - cornerZ ** 2)
  const threeArc = (side: 1 | -1) => {
    const cx = side * (hl - rim)
    const t = Math.asin(cornerZ / three)
    const pts = side === 1 ? arc(cx, three, Math.PI + t, Math.PI - t) : arc(cx, three, -t, t)
    const edgeX = side * hl
    const turnX = cx - side * cornerX
    return [[edgeX, y, -cornerZ], [turnX, y, -cornerZ], ...pts.slice(1, -1), [turnX, y, cornerZ], [edgeX, y, cornerZ]] as [number, number, number][]
  }

  return (
    <group>
      {/* Arena floor */}
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[length + 40, width + 40]} />
        <meshStandardMaterial color="#0f1424" roughness={1} />
      </mesh>
      {/* Wooden court */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.005} receiveShadow>
        <planeGeometry args={[length, width]} />
        <meshStandardMaterial color="#c99566" roughness={0.45} />
      </mesh>
      {/* Painted keys */}
      {[1, -1].map((s) => (
        <mesh key={s} rotation-x={-Math.PI / 2} position={[s * (hl - keyLen / 2), 0.008, 0]}>
          <planeGeometry args={[keyLen, keyHalf * 2]} />
          <meshStandardMaterial color="#2a4fa8" roughness={0.5} />
        </mesh>
      ))}
      <Line points={[[-hl, y, -hw], [hl, y, -hw], [hl, y, hw], [-hl, y, hw], [-hl, y, -hw]]} color={LINE} lineWidth={2} />
      <Line points={[[0, y, -hw], [0, y, hw]]} color={LINE} lineWidth={2} />
      <Line points={arc(0, 1.8, 0, Math.PI * 2, 64)} color={LINE} lineWidth={2} />
      {[1, -1].map((s) => (
        <group key={s}>
          <Line points={threeArc(s as 1 | -1)} color={LINE} lineWidth={2} />
          <Line
            points={[[s * hl, y, -keyHalf], [s * (hl - keyLen), y, -keyHalf], [s * (hl - keyLen), y, keyHalf], [s * hl, y, keyHalf]]}
            color={LINE}
            lineWidth={2}
          />
          {/* Backboard and rim at regulation height */}
          <mesh position={[s * (hl - 1.2), 3.35, 0]}>
            <boxGeometry args={[0.05, 1.05, 1.8]} />
            <meshStandardMaterial color="#dfe6f5" transparent opacity={0.5} />
          </mesh>
          <mesh position={[s * (hl - rim), 3.05, 0]} rotation-x={Math.PI / 2}>
            <torusGeometry args={[0.23, 0.02, 8, 24]} />
            <meshStandardMaterial color="#f08a3c" />
          </mesh>
        </group>
      ))}
    </group>
  )
}
