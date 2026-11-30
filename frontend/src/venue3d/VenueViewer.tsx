import { CameraControls, Html } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { Eye, Info, Maximize2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { PriceTier } from '../data/types'
import { formatINR, formatNumber } from '../lib/format'
import Bowl from './Bowl'
import Court from './Court'
import Seats from './Seats'
import { COLORS, MAX_SELECTION, mockStatus } from './status'
import type { SeatInfo, VenueLayout } from './types'

type Props = { eventId: string; venueId: string; tiers: PriceTier[]; isDemo: boolean }
type Mode = 'overview' | 'section' | 'seat'

const OVERVIEW = { position: [0, 70, 84] as const, target: [0, -3, 5] as const }

export default function VenueViewer({ eventId, venueId, tiers, isDemo }: Props) {
  const [layout, setLayout] = useState<VenueLayout | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [hover, setHover] = useState<number | null>(null)
  const [active, setActive] = useState<number | null>(null)
  const [mode, setMode] = useState<Mode>('overview')
  const [selected, setSelected] = useState<number[]>([])
  const [notice, setNotice] = useState<string | null>(null)
  const controls = useRef<CameraControls>(null)

  useEffect(() => {
    fetch(`/venues/${venueId}.layout.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(setLayout)
      .catch((e) => setError(String(e)))
  }, [venueId])

  const price = useMemo(() => Object.fromEntries(tiers.map((t) => [t.name, t.pricePaise])), [tiers])

  const statuses = useMemo(
    () =>
      layout?.seats.map(([sec, row, num]) => {
        const s = layout.sections[sec]
        return mockStatus(eventId, `${s.id}-${row}-${num}`, s.tier)
      }) ?? [],
    [layout, eventId],
  )

  const seatInfo = (i: number): SeatInfo => {
    const [sec, row, number, x, y, z, yaw] = layout!.seats[i]
    const section = layout!.sections[sec]
    return { index: i, id: `${section.id}-${row}-${number}`, section, row, number, position: [x, y, z], yaw }
  }

  // ---- Camera moves (all animated) ----
  const flyOverview = () => {
    controls.current?.setLookAt(...OVERVIEW.position, ...OVERVIEW.target, true)
    setMode('overview')
    setActive(null)
  }
  const flySection = (sec: number) => {
    const cam = layout!.sections[sec].camera
    if (!cam) return
    controls.current?.setLookAt(...cam.position, ...cam.target, true)
    setMode('section')
    setActive(sec)
  }
  const flySeat = (i: number) => {
    const [x, y, z] = seatInfo(i).position
    // Eye height of a seated adult (about 1.15 m above the seat's tread), looking at centre court.
    controls.current?.setLookAt(x * 0.995, y + 1.15, z * 0.995, 0, 1.2, 0, true)
    setMode('seat')
    setActive(layout!.seats[i][0])
  }

  const onSeatClick = (i: number) => {
    const sec = layout!.seats[i][0]
    if (mode === 'overview' || sec !== active) {
      flySection(sec)
      return
    }
    if (statuses[i] === 'booked') {
      setNotice('That seat is already booked.')
      return
    }
    setSelected((cur) => {
      if (cur.includes(i)) return cur.filter((s) => s !== i)
      if (cur.length >= MAX_SELECTION) {
        setNotice(`You can pick up to ${MAX_SELECTION} seats.`)
        return cur
      }
      return [...cur, i]
    })
  }

  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => setNotice(null), 2500)
    return () => clearTimeout(t)
  }, [notice])

  if (error) return <Placeholder text={`Could not load the venue layout (${error}).`} />
  if (!layout) return <Placeholder text="Loading the 3D venue…" />

  const selectedSet = new Set(selected)
  const total = selected.reduce((sum, i) => sum + (price[seatInfo(i).section.tier] ?? 0), 0)
  const hoverSection = hover !== null ? layout.sections[hover] : null

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
      <div className="relative h-[70vh] min-h-[480px] overflow-hidden rounded-xl border border-line bg-[#070a12]">
        <Canvas
          dpr={[1, 1.5]}
          camera={{ position: [...OVERVIEW.position], fov: 45, near: 0.1, far: 600 }}
          onPointerMissed={() => setHover(null)}
        >
          <color attach="background" args={['#070a12']} />
          <fog attach="fog" args={['#070a12', 90, 220]} />
          <ambientLight intensity={0.45} />
          <hemisphereLight args={['#9fb6ff', '#1a1208', 0.5]} />
          <directionalLight position={[20, 60, 30]} intensity={1.1} />
          <pointLight position={[0, 22, 0]} intensity={900} distance={70} color="#fff2df" />
          <CameraControls
            ref={controls}
            makeDefault
            minDistance={2}
            maxDistance={160}
            maxPolarAngle={Math.PI / 2.05}
            smoothTime={0.6}
          />
          <Court length={layout.field.length} width={layout.field.width} />
          <Bowl rings={layout.rings} power={layout.shapePower} />
          <Seats
            layout={layout}
            statuses={statuses}
            selected={selectedSet}
            hoverSection={hover}
            activeSection={active}
            onHover={setHover}
            onSeatClick={onSeatClick}
          />
          {hoverSection?.center && (
            <Html position={[hoverSection.center[0], hoverSection.center[1] + 3, hoverSection.center[2]]} center>
              <div className="pointer-events-none whitespace-nowrap rounded-md border border-line bg-ink/90 px-3 py-1.5 text-xs text-white shadow-lg">
                <p className="font-semibold">{hoverSection.name}</p>
                <p className="text-muted">
                  {hoverSection.tier} · from {formatINR(price[hoverSection.tier] ?? 0)}
                  {isDemo && ' (sample)'}
                </p>
              </div>
            </Html>
          )}
        </Canvas>

        {/* Overlays */}
        <div className="pointer-events-none absolute left-3 top-3 flex flex-col gap-2">
          <span className="pointer-events-auto inline-flex w-fit items-center gap-1.5 rounded-full border border-line bg-ink/80 px-3 py-1 text-xs text-muted" title={layout.notes}>
            <Info className="size-3.5" aria-hidden /> Approximate layout · {formatNumber(layout.seatTotal)} of {formatNumber(layout.capacity)} seats
          </span>
          <p className="rounded-md bg-ink/70 px-3 py-1.5 text-xs text-muted">
            {mode === 'overview' && 'Click a block to fly in. Drag to rotate, scroll to zoom.'}
            {mode === 'section' && 'Click seats to select them. Click another block to move.'}
            {mode === 'seat' && 'This is roughly the view from your seat.'}
          </p>
        </div>
        {mode !== 'overview' && (
          <button
            onClick={flyOverview}
            className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-lg border border-line bg-ink/80 px-3 py-1.5 text-sm hover:border-accent"
          >
            <Maximize2 className="size-4" aria-hidden /> Overview
          </button>
        )}
        {notice && (
          <p className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-lg bg-red-500/90 px-4 py-2 text-sm text-white">{notice}</p>
        )}
      </div>

      {/* Seat panel */}
      <aside className="flex flex-col rounded-xl border border-line bg-panel p-4">
        <h3 className="font-semibold">Your seats</h3>
        <Legend />
        {selected.length === 0 ? (
          <p className="mt-4 text-sm text-muted">No seats yet. Fly into a block and click up to {MAX_SELECTION} seats.</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {selected.map((i) => {
              const s = seatInfo(i)
              return (
                <li key={i} className="rounded-lg border border-line p-3 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-medium">{s.section.name}</p>
                      <p className="text-muted">Row {s.row} · Seat {s.number}</p>
                    </div>
                    <button aria-label="Remove seat" onClick={() => setSelected((c) => c.filter((x) => x !== i))} className="text-muted hover:text-white">
                      <X className="size-4" />
                    </button>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <button onClick={() => flySeat(i)} className="inline-flex items-center gap-1 text-xs text-accent hover:underline">
                      <Eye className="size-3.5" aria-hidden /> View from seat
                    </button>
                    <span className="font-semibold">{formatINR(price[s.section.tier] ?? 0)}</span>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
        <div className="mt-auto border-t border-line pt-4">
          <div className="flex justify-between text-sm">
            <span className="text-muted">Total {isDemo && '(sample)'}</span>
            <span className="font-semibold">{formatINR(total)}</span>
          </div>
          <p className="mt-1 text-xs text-muted">Excludes GST and booking fee.</p>
          <button disabled className="mt-3 w-full cursor-not-allowed rounded-lg bg-accent/40 py-2.5 text-sm font-semibold text-ink">
            Checkout arrives in Phase 7
          </button>
        </div>
      </aside>
    </div>
  )
}

function Legend() {
  const items = [
    ['Available', COLORS.available],
    ['Courtside', COLORS.premium],
    ['Selected', COLORS.selected],
    ['Booked', COLORS.booked],
  ]
  return (
    <ul className="mt-3 grid grid-cols-2 gap-1.5 text-xs text-muted">
      {items.map(([label, color]) => (
        <li key={label} className="flex items-center gap-1.5">
          <span className="size-3 rounded-sm" style={{ background: color }} /> {label}
        </li>
      ))}
    </ul>
  )
}

function Placeholder({ text }: { text: string }) {
  return (
    <div className="flex h-[50vh] items-center justify-center rounded-xl border border-dashed border-line bg-panel text-sm text-muted">
      {text}
    </div>
  )
}
