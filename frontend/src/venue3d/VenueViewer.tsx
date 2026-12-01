import { CameraControls, Html } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { Eye, Info, Lock, Maximize2, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import MockCheckout from '../components/MockCheckout'
import PriceBreakdown from '../components/PriceBreakdown'
import SignInForm from '../components/SignInForm'
import { ApiError, deleteJSON, getJSON, postJSON, type Availability, type Hold, type Order, type PriceTier } from '../lib/api'
import { createOrder, payWithMock, payWithRazorpay } from '../lib/checkout'
import { useAuth } from '../lib/auth'
import { formatINR, formatNumber } from '../lib/format'
import { useApi } from '../lib/useApi'
import Bowl from './Bowl'
import CricketGround from './CricketGround'
import { ConcertStage, FootballPitch, KabaddiCourt } from './Pitches'
import Court from './Court'
import HoldTimer from './HoldTimer'
import Seats from './Seats'
import { COLORS, MAX_SELECTION } from './status'
import type { SeatInfo, SeatStatus, VenueLayout } from './types'

type Props = { eventId: string; venueId: string; tiers: PriceTier[]; isDemo: boolean }
type Mode = 'overview' | 'section' | 'seat'

/** Camera distances scale with the venue: R = the outermost ring's long radius. */
function overviewFor(layout: VenueLayout | null) {
  const R = layout?.rings.at(-1)?.a ?? 44
  return {
    R,
    position: [0, 1.6 * R, 1.9 * R] as [number, number, number],
    target: [0, -0.07 * R, 0.11 * R] as [number, number, number],
  }
}


export default function VenueViewer({ eventId, venueId, tiers, isDemo }: Props) {
  // The seat layout (positions) rarely changes; availability changes as people book.
  const { data: layout, error } = useApi<VenueLayout>(`/venues/${venueId}/layout`)
  // Re-check every 10 s so seats other people hold or book turn dark without a reload.
  const availability = useApi<Availability>(`/events/${eventId}/availability`, 10_000)
  const { user } = useAuth()
  const [hold, setHold] = useState<Hold | null>(null)
  const [busy, setBusy] = useState(false)
  const [mockOrder, setMockOrder] = useState<Order | null>(null)
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const focus = params.get('focus') // a section code, e.g. "L1-D", set by the AI assistant
  const [hover, setHover] = useState<number | null>(null)
  const [active, setActive] = useState<number | null>(null)
  const [mode, setMode] = useState<Mode>('overview')
  const [selected, setSelected] = useState<number[]>([])
  const [notice, setNotice] = useState<string | null>(null)
  const controls = useRef<CameraControls>(null)

  // After a reload (or signing in), pick up your hold for this event if you still have one.
  useEffect(() => {
    if (!user) return
    let live = true
    getJSON<Hold | null>(`/holds/current?event_id=${encodeURIComponent(eventId)}`)
      .then((h) => {
        if (live && h) {
          setHold(h)
          setSelected(h.seats.map((s) => s.seq))
        }
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [user, eventId])

  const price = useMemo(() => Object.fromEntries(tiers.map((t) => [t.name, t.pricePaise])), [tiers])

  const view = useMemo(() => overviewFor(layout), [layout])
  const [seatedTotal, standingTotal] = useMemo(() => {
    let seated = 0
    let standing = 0
    for (const sec of layout?.sections ?? []) {
      if (sec.standing) standing += sec.seatCount
      else seated += sec.seatCount
    }
    return [seated, standing]
  }, [layout])

  const statuses = useMemo<SeatStatus[]>(() => {
    if (!layout) return []
    const taken = new Set(availability.data?.booked ?? [])
    return layout.seats.map((_, i) => (taken.has(i) ? 'booked' : 'available'))
  }, [layout, availability.data])

  const seatInfo = (i: number): SeatInfo => {
    const [sec, row, number, x, y, z, yaw] = layout!.seats[i]
    const section = layout!.sections[sec]
    return { index: i, id: `${section.id}-${row}-${number}`, section, row, number, position: [x, y, z], yaw }
  }

  // ---- Camera moves (all animated) ----
  const flyOverview = () => {
    controls.current?.setLookAt(...view.position, ...view.target, true)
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
    const info = seatInfo(i)
    const [x, y, z] = info.position
    const [fx, fz] = layout!.field.focus ?? [0, 0]
    // Eye height: about 1.15 m above the tread when seated, 1.65 m when standing. Look at the
    // field centre, or the stage at a concert.
    const eye = info.section.standing ? 1.65 : 1.15
    controls.current?.setLookAt(x + (fx - x) * 0.005, y + eye, z + (fz - z) * 0.005, fx, info.section.standing ? 4 : 1.2, fz, true)
    setMode('seat')
    setActive(layout!.seats[i][0])
  }

  // The assistant links here with ?focus=<section>: fly the camera to that block.
  useEffect(() => {
    if (!layout || !focus) return
    const idx = layout.sections.findIndex((s) => s.id === focus)
    if (idx < 0) return
    const t = setTimeout(() => flySection(idx), 400) // give the camera controls a moment to mount
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout, focus])

  const onSeatClick = (i: number) => {
    const sec = layout!.seats[i][0]
    if (mode === 'overview' || sec !== active) {
      flySection(sec)
      return
    }
    if (hold) {
      setNotice('Release your hold to change seats.')
      return
    }
    if (layout!.sections[sec].standing) {
      // Standing zones sell entry: clicking anywhere in the zone adds the next free spot.
      const next = layout!.seats.findIndex((st, j) => st[0] === sec && statuses[j] === 'available' && !selected.includes(j))
      if (next < 0) setNotice('This standing zone is sold out.')
      else if (selected.length >= MAX_SELECTION) setNotice(`You can pick up to ${MAX_SELECTION} tickets.`)
      else setSelected((cur) => [...cur, next])
      return
    }
    if (statuses[i] === 'booked' && !selected.includes(i)) {
      setNotice('That seat is taken.')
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

  const seatLabel = (i: number) => {
    const s = seatInfo(i)
    return `${s.section.name}, Row ${s.row}, Seat ${s.number}`
  }

  const holdSeats = async () => {
    setBusy(true)
    try {
      const h = await postJSON<Hold>('/holds', { eventId, seats: selected })
      setHold(h)
    } catch (err) {
      if (err instanceof ApiError && err.code === 'SEAT_UNAVAILABLE') {
        // Someone got there first: drop those seats and show the fresh map.
        const lost = err.seats.length ? err.seats : selected
        setSelected((cur) => cur.filter((s) => !lost.includes(s)))
        setNotice(`Just taken by someone else: ${lost.map(seatLabel).join('; ')}`)
      } else {
        setNotice((err as Error).message)
      }
    } finally {
      setBusy(false)
      availability.reload()
    }
  }

  const releaseHold = async () => {
    if (!hold) return
    setBusy(true)
    try {
      await deleteJSON(`/holds/${hold.id}`)
    } finally {
      setHold(null)
      setBusy(false)
      availability.reload()
    }
  }

  const failCheckout = (err: unknown) => {
    const e = err as ApiError
    if (e.code === 'HOLD_EXPIRED' || e.code === 'SEATS_LOST') {
      setHold(null)
      setSelected([])
      availability.reload()
    }
    setNotice(e.message)
  }

  const pay = async () => {
    if (!hold) return
    setBusy(true)
    try {
      const order = await createOrder(hold.id)
      if (order.provider === 'mock') {
        setMockOrder(order) // the test-checkout dialog takes over from here
        return
      }
      const code = await payWithRazorpay(order)
      navigate(`/bookings/${code}`)
    } catch (err) {
      failCheckout(err)
    } finally {
      setBusy(false)
    }
  }

  const payMock = async () => {
    if (!mockOrder) return
    setBusy(true)
    try {
      const code = await payWithMock(mockOrder)
      navigate(`/bookings/${code}`)
    } catch (err) {
      setMockOrder(null)
      failCheckout(err)
    } finally {
      setBusy(false)
    }
  }

  const onExpire = useCallback(() => {
    setHold(null)
    setSelected([])
    setNotice('Your hold expired, so the seats were released.')
    availability.reload()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [availability.reload])

  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => setNotice(null), 4000)
    return () => clearTimeout(t)
  }, [notice])

  if (error) return <Placeholder text={`Could not load the venue layout (${error.message}).`} />
  if (!layout) return <Placeholder text="Loading the 3D venue…" />

  const selectedSet = new Set(selected)
  const total = selected.reduce((sum, i) => sum + (price[seatInfo(i).section.tier] ?? 0), 0)
  const hoverSection = hover !== null ? layout.sections[hover] : null

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
      <div className="relative h-[70vh] min-h-[480px] overflow-hidden rounded-xl border border-line bg-[#070a12]">
        <Canvas
          dpr={[1, 1.5]}
          camera={{ position: view.position, fov: 45, near: Math.max(0.1, view.R / 400), far: view.R * 10 }}
          onPointerMissed={() => setHover(null)}
        >
          <color attach="background" args={['#070a12']} />
          <fog attach="fog" args={['#070a12', view.R * 2, view.R * 5]} />
          <ambientLight intensity={0.45} />
          <hemisphereLight args={['#9fb6ff', '#1a1208', 0.5]} />
          <directionalLight position={[20, 60, 30]} intensity={1.1} />
          <pointLight position={[0, view.R * 0.5, 0]} intensity={900 * (view.R / 44) ** 2} distance={view.R * 1.6} color="#fff2df" />
          <CameraControls
            ref={controls}
            makeDefault
            minDistance={2}
            maxDistance={view.R * 4}
            maxPolarAngle={Math.PI / 2.05}
            smoothTime={0.6}
          />
          <Field layout={layout} />
          <Bowl rings={layout.rings} power={layout.shapePower} />
          <Seats
            layout={layout}
            statuses={statuses}
            selected={selectedSet}
            hoverSection={hover}
            activeSection={active}
            pickWholeSections={mode === 'overview'}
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
            <Info className="size-3.5" aria-hidden /> Approximate layout · {formatNumber(seatedTotal)} of {formatNumber(layout.capacity)} seats
            {standingTotal > 0 && ` + ${formatNumber(standingTotal)} standing`}
            {availability.data && ` · ${formatNumber(availability.data.available)} available`}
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
        <Legend standing={layout.sections.some((x) => x.standing)} />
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
                      <p className="text-muted">{s.row === 'GA' ? `Standing entry #${s.number}` : `Row ${s.row} · Seat ${s.number}`}</p>
                    </div>
                    {!hold && (
                      <button aria-label="Remove seat" onClick={() => setSelected((c) => c.filter((x) => x !== i))} className="text-muted hover:text-white">
                        <X className="size-4" />
                      </button>
                    )}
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
          {hold ? (
            <PriceBreakdown b={hold.breakdown} isDemo={isDemo} />
          ) : (
            <>
              <div className="flex justify-between text-sm">
                <span className="text-muted">Tickets {isDemo && '(sample)'}</span>
                <span className="font-semibold">{formatINR(total)}</span>
              </div>
              <p className="mt-1 text-xs text-muted">GST and booking fee are shown once your seats are held.</p>
            </>
          )}

          {hold ? (
            <div className="mt-3 space-y-2">
              <p className="flex items-center justify-between rounded-lg bg-accent-soft px-3 py-2 text-sm">
                <span className="flex items-center gap-1.5"><Lock className="size-4 text-accent" aria-hidden /> Held for you</span>
                <HoldTimer expiresAt={hold.expiresAt} onExpire={onExpire} />
              </p>
              <button onClick={pay} disabled={busy} className="w-full rounded-lg bg-accent py-2.5 text-sm font-semibold text-ink transition hover:brightness-110 disabled:opacity-60">
                {busy ? 'Opening checkout…' : `Pay ${formatINR(hold.breakdown.totalPaise)}`}
              </button>
              <button onClick={releaseHold} disabled={busy} className="w-full rounded-lg border border-line py-2 text-sm text-muted hover:text-white">
                Release seats
              </button>
            </div>
          ) : !user && selected.length > 0 ? (
            <div className="mt-3">
              <p className="mb-2 text-sm">Sign in to hold these seats for 10 minutes.</p>
              <SignInForm compact />
            </div>
          ) : (
            <button
              onClick={holdSeats}
              disabled={busy || selected.length === 0}
              className="mt-3 w-full rounded-lg bg-accent py-2.5 text-sm font-semibold text-ink transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {busy ? 'Holding…' : 'Hold seats for 10 minutes'}
            </button>
          )}
        </div>
      </aside>
      {mockOrder && (
        <MockCheckout order={mockOrder} busy={busy} onPay={payMock} onCancel={() => setMockOrder(null)} />
      )}
    </div>
  )
}

function Legend({ standing }: { standing: boolean }) {
  const items = [
    ['Available', COLORS.available],
    ['Premium', COLORS.premium],
    ...(standing ? [['Standing', COLORS.standing]] : []),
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

/** Draws the playing area for the venue type: court, cricket ground, football pitch or concert stage. */
function Field({ layout }: { layout: VenueLayout }) {
  const f = layout.field
  const props = { length: f.length, width: f.width }
  switch (f.kind) {
    case 'cricket':
      return <CricketGround {...props} />
    case 'football':
      return <FootballPitch {...props} apron={f.apron} track={f.track} power={layout.shapePower} />
    case 'kabaddi':
      return <KabaddiCourt {...props} />
    case 'concert':
      return <ConcertStage {...props} apron={f.apron} track={f.track} power={layout.shapePower} focus={f.focus ?? [0, 0]} />
    default:
      return <Court {...props} />
  }
}
