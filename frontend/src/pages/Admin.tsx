import { Pencil, Plus, Save, X } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { ErrorNote, Loading } from '../components/Feedback'
import { getJSON, postJSON, putJSON, type Category, type PriceTier, type Venue } from '../lib/api'
import { useAuth } from '../lib/auth'
import { formatDate, formatINR, formatNumber } from '../lib/format'
import { useApi } from '../lib/useApi'

type AdminEvent = {
  id: string
  title: string
  venueName: string
  city: string
  startsAt: string
  seatTotal: number | null
  booked: number
  held: number
  ticketsSold: number
  revenuePaise: number
  tiers: PriceTier[]
}
type Summary = {
  totals: { bookings: number; tickets: number; revenuePaise: number; users: number }
  events: AdminEvent[]
  recentBookings: { code: string; eventTitle: string; userName: string; userEmail: string; seatCount: number; totalPaise: number; createdAt: string }[]
}

const rupeesToPaise = (v: string) => Math.round(Number(v.replace(/,/g, '')) * 100)

export default function Admin() {
  const { user, ready } = useAuth()
  const summary = useApi<Summary>(user?.role === 'admin' ? '/admin/summary' : null, 15_000)

  if (!ready) return <Loading />
  if (user?.role !== 'admin')
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <h1 className="text-2xl font-bold">Admins only</h1>
        <p className="mt-2 text-muted">
          In development, <Link to="/signin?next=/admin" className="text-accent">sign in</Link> with the email
          <span className="font-mono"> admin@venueverse.dev</span>.
        </p>
      </div>
    )
  if (summary.error) return <ErrorNote error={summary.error} />
  if (!summary.data) return <Loading />
  const { totals, events, recentBookings } = summary.data

  return (
    <div className="space-y-10">
      <h1 className="text-3xl font-bold">Admin dashboard</h1>

      <section className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {[
          ['Revenue', formatINR(totals.revenuePaise)],
          ['Tickets sold', formatNumber(totals.tickets)],
          ['Bookings', formatNumber(totals.bookings)],
          ['Users', formatNumber(totals.users)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-line bg-panel p-5">
            <p className="text-sm text-muted">{label}</p>
            <p className="mt-1 text-2xl font-semibold">{value}</p>
          </div>
        ))}
      </section>

      <section>
        <h2 className="text-xl font-semibold">Events</h2>
        <div className="mt-4 overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-panel text-muted">
              <tr>
                <th className="px-4 py-3 font-normal">Event</th>
                <th className="px-4 py-3 font-normal">Seats taken</th>
                <th className="px-4 py-3 text-right font-normal">Revenue</th>
                <th className="px-4 py-3 font-normal">Prices</th>
              </tr>
            </thead>
            <tbody>{events.map((e) => <EventRow key={e.id} e={e} onSaved={summary.reload} />)}</tbody>
          </table>
        </div>
      </section>

      <CreateEvent onCreated={summary.reload} />

      <section>
        <h2 className="text-xl font-semibold">Recent bookings</h2>
        {recentBookings.length === 0 ? <p className="mt-3 text-muted">None yet.</p> : (
          <div className="mt-4 overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="bg-panel text-muted">
                <tr><th className="px-4 py-3 font-normal">Code</th><th className="px-4 py-3 font-normal">Event</th><th className="px-4 py-3 font-normal">Customer</th><th className="px-4 py-3 text-right font-normal">Seats</th><th className="px-4 py-3 text-right font-normal">Paid</th></tr>
              </thead>
              <tbody>
                {recentBookings.map((b) => (
                  <tr key={b.code} className="border-t border-line">
                    <td className="px-4 py-3 font-mono">{b.code}</td>
                    <td className="px-4 py-3">{b.eventTitle}</td>
                    <td className="px-4 py-3 text-muted">{b.userName} · {b.userEmail}</td>
                    <td className="px-4 py-3 text-right">{b.seatCount}</td>
                    <td className="px-4 py-3 text-right">{formatINR(b.totalPaise)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}

function EventRow({ e, onSaved }: { e: AdminEvent; onSaved: () => void }) {
  const [editing, setEditing] = useState(false)
  const [prices, setPrices] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const sold = e.seatTotal ? (e.booked / e.seatTotal) * 100 : null

  const start = () => {
    setPrices(Object.fromEntries(e.tiers.map((t) => [t.name, String(t.pricePaise / 100)])))
    setError(null)
    setEditing(true)
  }
  const save = async () => {
    try {
      await putJSON(`/admin/events/${e.id}/prices`, { tiers: e.tiers.map((t) => ({ name: t.name, pricePaise: rupeesToPaise(prices[t.name]) })) })
      setEditing(false)
      onSaved()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <tr className="border-t border-line align-top">
      <td className="px-4 py-3">
        <Link to={`/events/${e.id}`} className="font-medium hover:text-accent">{e.title}</Link>
        <p className="text-xs text-muted">{e.venueName}, {e.city} · {formatDate(e.startsAt)}</p>
      </td>
      <td className="px-4 py-3">
        {sold === null ? <span className="text-muted">{e.ticketsSold} tickets sold (no seat map)</span> : (
          <div className="w-64">
            <div className="flex justify-between text-xs text-muted">
              <span>{formatNumber(e.booked)} / {formatNumber(e.seatTotal!)}</span>
              <span>{sold.toFixed(1)}%{e.held ? ` · ${e.held} held` : ''}</span>
            </div>
            <div className="mt-1 flex h-2 overflow-hidden rounded bg-ink">
              <div className="h-full bg-accent" style={{ width: `${(e.ticketsSold / e.seatTotal!) * 100}%` }} />
              <div className="h-full bg-muted/40" style={{ width: `${((e.booked - e.ticketsSold) / e.seatTotal!) * 100}%` }} />
            </div>
            {/* Seats booked by the seed data are not sales: show them apart, so the numbers stay honest. */}
            <p className="mt-1 text-xs text-muted">
              <span className="text-accent">{formatNumber(e.ticketsSold)} sold here</span> · {formatNumber(e.booked - e.ticketsSold)} pre-booked (demo data)
            </p>
          </div>
        )}
      </td>
      <td className="px-4 py-3 text-right">{formatINR(e.revenuePaise)}</td>
      <td className="px-4 py-3">
        {editing ? (
          <div className="space-y-1">
            {e.tiers.map((t) => (
              <label key={t.name} className="flex items-center justify-between gap-2 text-xs">
                <span className="text-muted">{t.name}</span>
                <span className="flex items-center gap-1">₹<input value={prices[t.name]} onChange={(ev) => setPrices({ ...prices, [t.name]: ev.target.value })} inputMode="decimal" className="w-24 rounded border border-line bg-ink px-2 py-1 text-right" /></span>
              </label>
            ))}
            {error && <p className="text-xs text-red-300">{error}</p>}
            <div className="flex gap-2 pt-1">
              <button onClick={save} className="inline-flex items-center gap-1 rounded bg-accent px-2 py-1 text-xs font-semibold text-ink"><Save className="size-3" /> Save</button>
              <button onClick={() => setEditing(false)} className="inline-flex items-center gap-1 rounded border border-line px-2 py-1 text-xs"><X className="size-3" /> Cancel</button>
            </div>
          </div>
        ) : (
          <div className="flex items-start justify-between gap-3">
            <p className="text-xs text-muted">{e.tiers.map((t) => `${t.name} ${formatINR(t.pricePaise)}`).join(' · ')}</p>
            <button onClick={start} aria-label={`Edit prices for ${e.title}`} className="text-muted hover:text-white"><Pencil className="size-4" /></button>
          </div>
        )}
      </td>
    </tr>
  )
}

function CreateEvent({ onCreated }: { onCreated: () => void }) {
  const categories = useApi<Category[]>('/categories')
  const venues = useApi<Venue[]>('/venues')
  const [form, setForm] = useState({ title: '', category: 'cricket', venueId: '', date: '', description: '' })
  const [tiers, setTiers] = useState<{ name: string; price: string; fixed: boolean }[]>([])
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  // A venue with a 3D seat map dictates which tiers must be priced.
  useEffect(() => {
    if (!form.venueId) return
    getJSON<{ tiers: string[] }>(`/admin/venues/${form.venueId}/tiers`).then((r) =>
      setTiers(r.tiers.length ? r.tiers.map((name) => ({ name, price: '', fixed: true })) : [{ name: 'General', price: '', fixed: false }]),
    )
  }, [form.venueId])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    try {
      const r = await postJSON<{ id: string }>('/admin/events', {
        title: form.title, category: form.category, venueId: form.venueId, description: form.description,
        startsAt: `${form.date}:00+05:30`, // the form is in IST
        tiers: tiers.map((t) => ({ name: t.name.trim(), pricePaise: rupeesToPaise(t.price) })),
      })
      setMessage(`Created: ${r.id}`)
      setForm({ ...form, title: '', description: '' })
      onCreated()
    } catch (err) {
      setMessage((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const input = 'w-full rounded-lg border border-line bg-ink px-3 py-2 text-sm'
  return (
    <section className="rounded-xl border border-line bg-panel p-5">
      <h2 className="flex items-center gap-2 text-xl font-semibold"><Plus className="size-5 text-accent" aria-hidden /> Add an event</h2>
      <p className="mt-1 text-sm text-muted">New events are marked as demo events. Only use real fixtures with a source.</p>
      <form onSubmit={submit} className="mt-4 grid gap-4 md:grid-cols-2">
        <label className="text-sm"><span className="text-muted">Title</span><input required minLength={3} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={`${input} mt-1`} /></label>
        <label className="text-sm"><span className="text-muted">Date and time (IST)</span><input required type="datetime-local" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className={`${input} mt-1`} /></label>
        <label className="text-sm"><span className="text-muted">Category</span>
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={`${input} mt-1`}>
            {categories.data?.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </select>
        </label>
        <label className="text-sm"><span className="text-muted">Venue</span>
          <select required value={form.venueId} onChange={(e) => setForm({ ...form, venueId: e.target.value })} className={`${input} mt-1`}>
            <option value="">Choose a venue</option>
            {venues.data?.map((v) => <option key={v.id} value={v.id}>{v.name}, {v.city}{v.hasLayout ? ' (3D)' : ''}</option>)}
          </select>
        </label>
        <label className="text-sm md:col-span-2"><span className="text-muted">Description</span><textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} className={`${input} mt-1`} /></label>
        {tiers.length > 0 && (
          <fieldset className="space-y-2 md:col-span-2">
            <legend className="text-sm text-muted">Ticket prices {tiers[0]?.fixed && '(set by this venue’s seat map)'}</legend>
            {tiers.map((t, i) => (
              <div key={i} className="flex gap-2">
                <input required value={t.name} readOnly={t.fixed} onChange={(e) => setTiers(tiers.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} placeholder="Tier name" className={`${input} ${t.fixed ? 'text-muted' : ''}`} />
                <input required value={t.price} onChange={(e) => setTiers(tiers.map((x, j) => (j === i ? { ...x, price: e.target.value } : x)))} placeholder="Price in ₹" inputMode="decimal" className={`${input} max-w-40`} />
              </div>
            ))}
            {!tiers[0]?.fixed && <button type="button" onClick={() => setTiers([...tiers, { name: '', price: '', fixed: false }])} className="text-sm text-accent">+ Add tier</button>}
          </fieldset>
        )}
        <div className="flex items-center gap-4 md:col-span-2">
          <button disabled={busy} className="rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-ink disabled:opacity-60">{busy ? 'Creating…' : 'Create event'}</button>
          {message && <p className="text-sm text-muted">{message}</p>}
        </div>
      </form>
    </section>
  )
}
