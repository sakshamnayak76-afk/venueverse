import { Line } from '@react-three/drei'

// A cricket ground: an oval outfield of the published size, with a 22-yard pitch in the middle.
// Pitch, crease and inner-circle sizes come from the Laws of Cricket, not from the venue.
const YARD = 0.9144
const PITCH_LENGTH = 22 * YARD // 20.12 m between the stumps
const PITCH_WIDTH = 10 * 0.3048 // 3.05 m
const INNER_CIRCLE = 30 * YARD // 27.43 m fielding-restriction circle
const LINE = '#f3efe6'
// Layers are spread a few centimetres apart: at stadium scale, closer layers flicker (z-fighting).
const y = 0.12

type V3 = [number, number, number]

const ellipse = (rx: number, rz: number, steps = 160): V3[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const t = (2 * Math.PI * i) / steps
    return [rx * Math.cos(t), y, rz * Math.sin(t)]
  })

/** 30-yard circle: two semicircles around each set of stumps, joined by straight lines. */
function innerCircle(): V3[] {
  const half = PITCH_LENGTH / 2
  const arc = (cx: number, from: number, to: number) =>
    Array.from({ length: 41 }, (_, i) => {
      const t = from + ((to - from) * i) / 40
      return [cx + INNER_CIRCLE * Math.cos(t), y, INNER_CIRCLE * Math.sin(t)] as V3
    })
  return [...arc(half, -Math.PI / 2, Math.PI / 2), ...arc(-half, Math.PI / 2, (3 * Math.PI) / 2), [half, y, -INNER_CIRCLE]]
}

export default function CricketGround({ length, width }: { length: number; width: number }) {
  const rx = length / 2
  const rz = width / 2
  const half = PITCH_LENGTH / 2
  return (
    <group>
      {/* Ground beyond the boundary */}
      <mesh rotation-x={-Math.PI / 2} position-y={-0.1} scale={[rx + 30, rz + 30, 1]}>
        <circleGeometry args={[1, 96]} />
        <meshStandardMaterial color="#141a2a" roughness={1} />
      </mesh>
      {/* Outfield: the published oval */}
      <mesh rotation-x={-Math.PI / 2} scale={[rx, rz, 1]} receiveShadow>
        <circleGeometry args={[1, 128]} />
        <meshStandardMaterial color="#2f7d3b" roughness={0.9} />
      </mesh>
      {/* Mowing stripes: every other band, each cut to fit inside the oval at its outer edge */}
      {Array.from({ length: 9 }, (_, i) => {
        const x = -rx + (i * 2 + 1) * (rx / 9)
        const outer = Math.min(1, (Math.abs(x) + rx / 18) / rx)
        const chord = 2 * rz * Math.sqrt(1 - outer ** 2)
        return (
          <mesh key={i} rotation-x={-Math.PI / 2} position={[x, 0.04, 0]}>
            <planeGeometry args={[rx / 9, chord]} />
            <meshStandardMaterial color="#357f40" roughness={0.9} />
          </mesh>
        )
      })}
      <Line points={ellipse(rx * 0.97, rz * 0.97)} color={LINE} lineWidth={2} />
      <Line points={innerCircle()} color={LINE} lineWidth={1.5} dashed dashSize={1.2} gapSize={0.8} />
      {/* Pitch with popping creases and stumps */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.08}>
        <planeGeometry args={[PITCH_LENGTH + 2.5, PITCH_WIDTH]} />
        <meshStandardMaterial color="#c9b27a" roughness={0.95} />
      </mesh>
      {[1, -1].map((s) => (
        <group key={s}>
          <Line points={[[s * (half - 1.22), y, -PITCH_WIDTH / 2], [s * (half - 1.22), y, PITCH_WIDTH / 2]]} color={LINE} lineWidth={2} />
          <mesh position={[s * half, 0.36, 0]}>
            <boxGeometry args={[0.05, 0.71, 0.23]} />
            <meshStandardMaterial color="#f5e6c8" />
          </mesh>
        </group>
      ))}
    </group>
  )
}
