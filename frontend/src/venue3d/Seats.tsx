import type { ThreeEvent } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { BoxGeometry, Color, InstancedMesh, Object3D, Raycaster, Sphere, Vector3, type Intersection } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { COLORS } from './status'
import type { SeatStatus, VenueLayout } from './types'

type Props = {
  layout: VenueLayout
  statuses: SeatStatus[]
  selected: Set<number>
  hoverSection: number | null
  activeSection: number | null
  pickWholeSections: boolean // overview: the pointer picks blocks, not single seats
  onHover: (section: number | null) => void
  onSeatClick: (index: number) => void
}

const BIG_VENUE = 30_000 // above this, draw simpler chairs to keep the frame rate up

/** A chair: seat pan + backrest (or one block for very large venues). Faces -z in its own space. */
function chairGeometry(simple: boolean) {
  if (simple) return new BoxGeometry(0.44, 0.5, 0.42).translate(0, 0.45, 0.02)
  const seat = new BoxGeometry(0.44, 0.08, 0.42).translate(0, 0.42, 0)
  const back = new BoxGeometry(0.44, 0.46, 0.07).translate(0, 0.66, 0.19)
  return mergeGeometries([seat, back])!
}

type SectionIndex = { seats: number[]; sphere: Sphere }

/** Group seat indices by block and wrap each block in a bounding sphere. */
function indexSections(layout: VenueLayout): SectionIndex[] {
  const groups: number[][] = layout.sections.map(() => [])
  layout.seats.forEach(([sec], i) => groups[sec].push(i))
  return groups.map((seats) => {
    const pts = seats.map((i) => new Vector3(layout.seats[i][3], layout.seats[i][4] + 0.45, layout.seats[i][5]))
    const sphere = new Sphere().setFromPoints(pts)
    sphere.radius += 0.6
    return { seats, sphere }
  })
}

/**
 * All seats in ONE InstancedMesh (one draw call, even for 131,000 chairs).
 * Picking is custom: three.js would test every chair on every mouse move, which is far too slow
 * for a stadium. Instead we test each block's bounding sphere first, then only that block's seats.
 */
export default function Seats(props: Props) {
  const { layout, statuses, selected, hoverSection, activeSection, pickWholeSections, onHover, onSeatClick } = props
  const ref = useRef<InstancedMesh>(null)
  const count = layout.seats.length
  const geometry = useMemo(() => chairGeometry(count > BIG_VENUE), [count])
  const sections = useMemo(() => indexSections(layout), [layout])

  // Place every chair once.
  useLayoutEffect(() => {
    const mesh = ref.current!
    const o = new Object3D()
    layout.seats.forEach(([sec, , , x, y, z, yaw], i) => {
      o.position.set(x, y, z)
      o.rotation.set(0, yaw, 0)
      // Standing spots are drawn as flat floor markers, not chairs.
      if (layout.sections[sec].standing) o.scale.set(1.1, 0.08, 1.1)
      else o.scale.set(1, 1, 1)
      o.updateMatrix()
      mesh.setMatrixAt(i, o.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [layout])

  // Custom, fast picking (see comment above).
  useLayoutEffect(() => {
    const mesh = ref.current!
    const seatSphere = new Sphere(new Vector3(), 0.3)
    const hit = new Vector3()
    mesh.raycast = (raycaster: Raycaster, intersects: Intersection[]) => {
      const ray = raycaster.ray
      const candidates: { sec: number; dist: number }[] = []
      sections.forEach((s, sec) => {
        if (s.seats.length && ray.intersectSphere(s.sphere, hit)) candidates.push({ sec, dist: ray.origin.distanceTo(s.sphere.center) })
      })
      candidates.sort((a, b) => a.dist - b.dist)
      if (!candidates.length) return
      if (pickWholeSections) {
        const { sec, dist } = candidates[0]
        intersects.push({ distance: dist, point: sections[sec].sphere.center.clone(), object: mesh, instanceId: sections[sec].seats[0] })
        return
      }
      let best: Intersection | null = null
      for (const { sec } of candidates.slice(0, 3)) {
        for (const i of sections[sec].seats) {
          const [, , , x, y, z] = layout.seats[i]
          seatSphere.center.set(x, y + 0.45, z)
          if (ray.intersectSphere(seatSphere, hit)) {
            const d = ray.origin.distanceTo(hit)
            if (!best || d < best.distance) best = { distance: d, point: hit.clone(), object: mesh, instanceId: i }
          }
        }
      }
      if (best) intersects.push(best)
    }
  }, [sections, layout, pickWholeSections])

  // Recolour when status, selection or hover changes.
  useLayoutEffect(() => {
    const mesh = ref.current!
    const c = new Color()
    const white = new Color('#ffffff')
    const dark = new Color('#070a12')
    layout.seats.forEach(([sec], i) => {
      const s = layout.sections[sec]
      if (selected.has(i)) c.set(COLORS.selected)
      else if (statuses[i] === 'booked') c.set(COLORS.booked)
      else if (s.standing) c.set(COLORS.standing)
      else c.set(s.premium || s.tier === 'Courtside' ? COLORS.premium : COLORS.available)
      // Focus: dim every block except the one you flew into; lighten the hovered block.
      if (activeSection !== null && sec !== activeSection) c.lerp(dark, 0.55)
      else if (sec === hoverSection && !selected.has(i) && statuses[i] !== 'booked') c.lerp(white, 0.2)
      mesh.setColorAt(i, c)
    })
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [layout, statuses, selected, hoverSection, activeSection])

  const sectionOf = (e: ThreeEvent<PointerEvent | MouseEvent>) =>
    e.instanceId === undefined ? null : layout.seats[e.instanceId][0]

  return (
    <instancedMesh
      ref={ref}
      args={[geometry, undefined, count]}
      onPointerMove={(e) => {
        e.stopPropagation()
        const s = sectionOf(e)
        if (s !== hoverSection) onHover(s)
      }}
      onPointerOut={() => onHover(null)}
      onClick={(e) => {
        e.stopPropagation()
        if (e.instanceId !== undefined) onSeatClick(e.instanceId)
      }}
    >
      <meshStandardMaterial roughness={0.55} metalness={0.05} />
    </instancedMesh>
  )
}
