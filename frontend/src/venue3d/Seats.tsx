import type { ThreeEvent } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { BoxGeometry, Color, InstancedMesh, Object3D } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { COLORS } from './status'
import type { SeatStatus, VenueLayout } from './types'

type Props = {
  layout: VenueLayout
  statuses: SeatStatus[]
  selected: Set<number>
  hoverSection: number | null
  activeSection: number | null
  onHover: (section: number | null) => void
  onSeatClick: (index: number) => void
}

/** A simple chair: seat pan plus backrest. Faces -z in its own space. */
function chairGeometry() {
  const seat = new BoxGeometry(0.44, 0.08, 0.42).translate(0, 0.42, 0)
  const back = new BoxGeometry(0.44, 0.46, 0.07).translate(0, 0.66, 0.19)
  return mergeGeometries([seat, back])!
}

/**
 * All seats in one InstancedMesh: thousands of chairs, one draw call.
 * Each instance gets its own position, rotation and colour (from its status).
 */
export default function Seats({ layout, statuses, selected, hoverSection, activeSection, onHover, onSeatClick }: Props) {
  const ref = useRef<InstancedMesh>(null)
  const geometry = useMemo(() => chairGeometry(), [])
  const count = layout.seats.length

  // Place every chair once.
  useLayoutEffect(() => {
    const mesh = ref.current!
    const o = new Object3D()
    layout.seats.forEach(([, , , x, y, z, yaw], i) => {
      o.position.set(x, y, z)
      o.rotation.set(0, yaw, 0)
      o.updateMatrix()
      mesh.setMatrixAt(i, o.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [layout])

  // Recolour when status, selection or hover changes.
  useLayoutEffect(() => {
    const mesh = ref.current!
    const c = new Color()
    const white = new Color('#ffffff')
    const dark = new Color('#070a12')
    layout.seats.forEach(([sec], i) => {
      const tier = layout.sections[sec].tier
      if (selected.has(i)) c.set(COLORS.selected)
      else if (statuses[i] === 'booked') c.set(COLORS.booked)
      else c.set(tier === 'Courtside' ? COLORS.premium : COLORS.available)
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
      castShadow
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
