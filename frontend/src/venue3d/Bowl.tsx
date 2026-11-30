import { useMemo } from 'react'
import { BufferGeometry, Float32BufferAttribute } from 'three'
import { superellipse } from './geometry'
import type { Ring } from './types'

const SEGMENTS = 240
const SEAT_SETBACK = 0.45 // tread starts this far in front of the seat line

/**
 * Stepped concrete bowl: one flat tread per row plus the riser in front of it.
 * Built as a single mesh from the layout's rings, so any venue shape works.
 */
export default function Bowl({ rings, power }: { rings: Ring[]; power: number }) {
  const { steps, fascia } = useMemo(() => buildBowl(rings, power), [rings, power])
  return (
    <group>
      <mesh geometry={steps} receiveShadow>
        <meshStandardMaterial color="#1a2134" roughness={0.95} />
      </mesh>
      {/* Glowing band on the front of each upper tier, like the orange ring in the Reel. */}
      <mesh geometry={fascia}>
        <meshStandardMaterial color="#f08a3c" emissive="#f08a3c" emissiveIntensity={0.6} roughness={0.4} />
      </mesh>
    </group>
  )
}

function buildBowl(rings: Ring[], n: number) {
  const pos: number[] = []
  const idx: number[] = []
  const fPos: number[] = []
  const fIdx: number[] = []

  // Adds a closed band between two loops of points.
  const band = (loopA: number[][], loopB: number[][], P: number[], I: number[]) => {
    const base = P.length / 3
    for (let i = 0; i <= SEGMENTS; i++) {
      P.push(...loopA[i % SEGMENTS], ...loopB[i % SEGMENTS])
    }
    for (let i = 0; i < SEGMENTS; i++) {
      const a = base + i * 2
      I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
    }
  }
  const loop = (a: number, b: number, y: number) =>
    Array.from({ length: SEGMENTS }, (_, i) => {
      const [x, z] = superellipse(a, b, n, (2 * Math.PI * i) / SEGMENTS)
      return [x, y, z]
    })

  rings.forEach((r, i) => {
    const prev = rings[i - 1]
    const firstOfTier = !prev || prev.tier !== r.tier
    const a0 = r.a - SEAT_SETBACK
    const b0 = r.b - SEAT_SETBACK
    const inner = loop(a0, b0, r.y)
    band(inner, loop(a0 + r.depth, b0 + r.depth, r.y), pos, idx) // tread
    if (r.y > 0) {
      const isFascia = firstOfTier && (r.level ?? 0) >= 2 // front of each upper level glows, like the Reel
      const drop = firstOfTier ? (isFascia ? 1.6 : r.y - (prev?.y ?? 0)) : r.y - prev.y
      const lower = loop(a0, b0, r.y - drop)
      band(lower, inner, isFascia ? fPos : pos, isFascia ? fIdx : idx)
    }
  })

  const make = (P: number[], I: number[]) => {
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(P, 3))
    g.setIndex(I)
    g.computeVertexNormals()
    return g
  }
  return { steps: make(pos, idx), fascia: make(fPos, fIdx) }
}
