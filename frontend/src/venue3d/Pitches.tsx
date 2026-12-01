import { Line } from '@react-three/drei'
import { useMemo } from 'react'
import { BufferGeometry, Float32BufferAttribute } from 'three'
import { superellipse } from './geometry'

// Football pitch, kabaddi court and concert stage. Pitch markings use the Laws of the Game;
// kabaddi markings use the standard court rules. Only the overall pitch size comes from the venue.
type V3 = [number, number, number]
const LINE = '#f3efe6'
const Y = 0.1 // markings sit 10 cm up: closer layers flicker at stadium scale

const circle = (cx: number, r: number, from = 0, to = Math.PI * 2, steps = 64): V3[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const t = from + ((to - from) * i) / steps
    return [cx + r * Math.cos(t), Y, r * Math.sin(t)]
  })
const rect = (x0: number, x1: number, z0: number, z1: number): V3[] => [[x0, Y, z0], [x1, Y, z0], [x1, Y, z1], [x0, Y, z1], [x0, Y, z0]]

/** A flat ring (e.g. an athletics track) between two rounded-rectangle loops. */
function Ring({ a, b, width, power, y, color }: { a: number; b: number; width: number; power: number; y: number; color: string }) {
  const geometry = useMemo(() => {
    const N = 200
    const pos: number[] = []
    const idx: number[] = []
    for (let i = 0; i <= N; i++) {
      const t = (2 * Math.PI * i) / N
      const [x0, z0] = superellipse(a, b, power, t)
      const [x1, z1] = superellipse(a + width, b + width, power, t)
      pos.push(x0, y, z0, x1, y, z1)
    }
    for (let i = 0; i < N; i++) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3)
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(pos, 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    return g
  }, [a, b, width, power, y])
  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial color={color} roughness={0.95} side={2} />
    </mesh>
  )
}

function Floor({ size }: { size: number }) {
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={-0.1}>
      <planeGeometry args={[size, size]} />
      <meshStandardMaterial color="#141a2a" roughness={1} />
    </mesh>
  )
}

export function FootballPitch({ length, width, apron, track, power, covered = false }: {
  length: number; width: number; apron: number; track?: boolean; power: number; covered?: boolean
}) {
  const hl = length / 2
  const hw = width / 2
  const stripes = Math.round(length / 7)
  return (
    <group>
      <Floor size={length + apron * 2 + 120} />
      {/* Grass to the edge of the stands (or concert flooring over it) */}
      <mesh rotation-x={-Math.PI / 2} position-y={0}>
        <planeGeometry args={[length + 8, width + 8]} />
        <meshStandardMaterial color={covered ? '#1d2233' : '#2f7d3b'} roughness={0.95} />
      </mesh>
      {!covered &&
        Array.from({ length: stripes }, (_, i) =>
          i % 2 ? null : (
            <mesh key={i} rotation-x={-Math.PI / 2} position={[-hl + (i + 0.5) * (length / stripes), 0.04, 0]}>
              <planeGeometry args={[length / stripes, width]} />
              <meshStandardMaterial color="#367f42" roughness={0.95} />
            </mesh>
          ),
        )}
      {track && <Ring a={hl + 6} b={hw + 6} width={12.2} power={power} y={0.02} color="#9c3b2b" /> /* 10 lanes × 1.22 m */}
      {!covered && (
        <group>
          <Line points={rect(-hl, hl, -hw, hw)} color={LINE} lineWidth={2} />
          <Line points={[[0, Y, -hw], [0, Y, hw]]} color={LINE} lineWidth={2} />
          <Line points={circle(0, 9.15)} color={LINE} lineWidth={2} />
          {[1, -1].map((s) => (
            <group key={s}>
              <Line points={rect(s * hl, s * (hl - 16.5), -20.16, 20.16)} color={LINE} lineWidth={2} />
              <Line points={rect(s * hl, s * (hl - 5.5), -9.16, 9.16)} color={LINE} lineWidth={2} />
              {/* Penalty arc: the part of the 9.15 m circle around the spot that lies outside the box */}
              <Line points={circle(s * (hl - 11), 9.15, s === 1 ? Math.PI - 0.925 : -0.925, s === 1 ? Math.PI + 0.925 : 0.925, 24)} color={LINE} lineWidth={2} />
              {/* Goal: 7.32 m wide, 2.44 m high */}
              <mesh position={[s * (hl + 0.6), 1.22, 0]}>
                <boxGeometry args={[1.2, 2.44, 7.32]} />
                <meshStandardMaterial color="#e8edf6" transparent opacity={0.35} />
              </mesh>
            </group>
          ))}
        </group>
      )}
    </group>
  )
}

export function KabaddiCourt({ length, width }: { length: number; width: number }) {
  const hl = length / 2
  const hw = width / 2
  return (
    <group>
      <Floor size={120} />
      <mesh rotation-x={-Math.PI / 2} position-y={0}>
        <planeGeometry args={[length + 8, width + 8]} />
        <meshStandardMaterial color="#1f3a7a" roughness={0.7} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.03}>
        <planeGeometry args={[length, width]} />
        <meshStandardMaterial color="#d9772b" roughness={0.6} />
      </mesh>
      <Line points={rect(-hl, hl, -hw, hw)} color={LINE} lineWidth={2} />
      <Line points={[[0, Y, -hw], [0, Y, hw]]} color={LINE} lineWidth={3} />
      {[1, -1].map((s) => (
        <group key={s}>
          <Line points={[[s * 3.75, Y, -hw + 1], [s * 3.75, Y, hw - 1]]} color={LINE} lineWidth={2} /> {/* baulk line */}
          <Line points={[[s * 4.75, Y, -hw + 1], [s * 4.75, Y, hw - 1]]} color={LINE} lineWidth={1} /> {/* bonus line */}
          <Line points={[[-hl, Y, s * (hw - 1)], [hl, Y, s * (hw - 1)]]} color={LINE} lineWidth={1} /> {/* lobby */}
        </group>
      ))}
    </group>
  )
}

/** Concert: the pitch is covered, with a stage at the focus end and two LED screens. */
export function ConcertStage({ length, width, apron, track, power, focus }: {
  length: number; width: number; apron: number; track?: boolean; power: number; focus: [number, number]
}) {
  const [fx] = focus
  const hl = length / 2
  return (
    <group>
      <FootballPitch length={length} width={width} apron={apron} track={track} power={power} covered />
      <group position={[Math.min(fx, -hl + 8), 0, 0]}>
        {/* Stage deck, 15 m deep and 40 m wide */}
        <mesh position={[0, 1.1, 0]}>
          <boxGeometry args={[15, 2.2, 40]} />
          <meshStandardMaterial color="#20242f" roughness={0.6} />
        </mesh>
        {/* Roof truss on four towers */}
        {[[-7, -19], [-7, 19], [7, -19], [7, 19]].map(([x, z]) => (
          <mesh key={`${x}${z}`} position={[x, 10, z]}>
            <boxGeometry args={[0.8, 20, 0.8]} />
            <meshStandardMaterial color="#3a4152" metalness={0.6} roughness={0.4} />
          </mesh>
        ))}
        <mesh position={[0, 20, 0]}>
          <boxGeometry args={[16, 1.2, 40]} />
          <meshStandardMaterial color="#3a4152" metalness={0.6} roughness={0.4} />
        </mesh>
        {/* Back screen and side screens (glowing) */}
        <mesh position={[-7.4, 10, 0]} rotation-y={Math.PI / 2}>
          <planeGeometry args={[34, 14]} />
          <meshStandardMaterial color="#6a3cff" emissive="#7b4dff" emissiveIntensity={0.9} side={2} />
        </mesh>
        {[-27, 27].map((z) => (
          <mesh key={z} position={[2, 9, z]} rotation-y={Math.PI / 2}>
            <planeGeometry args={[12, 7]} />
            <meshStandardMaterial color="#f08a3c" emissive="#f08a3c" emissiveIntensity={0.8} side={2} />
          </mesh>
        ))}
      </group>
    </group>
  )
}
