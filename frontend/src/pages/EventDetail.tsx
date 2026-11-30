import { Box, CalendarDays, MapPin } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { Link, useParams } from 'react-router'
import { DemoBadge, SourceLink } from '../components/Badges'
import { ErrorNote, Loading } from '../components/Feedback'
import type { Category, EventDetail as Event } from '../lib/api'
import { formatDate, formatINR, formatNumber, formatTime } from '../lib/format'
import { useApi } from '../lib/useApi'
import NotFound from './NotFound'

// The 3D code (three.js) is large, so it only downloads when an event page needs it.
const VenueViewer = lazy(() => import('../venue3d/VenueViewer'))

export default function EventDetail() {
  const { id = '' } = useParams()
  const { data: event, error, loading } = useApi<Event>(`/events/${id}`)
  const categories = useApi<Category[]>('/categories')
  if (error && 'status' in error && error.status === 404) return <NotFound />
  if (error) return <ErrorNote error={error} />
  if (loading || !event) return <Loading />
  const venue = event.venue
  const isDemo = event.sourceType === 'demo'
  const has3D = venue.hasLayout
  const categoryName = categories.data?.find((c) => c.slug === event.category)?.name ?? ''

  return (
    <div className="space-y-8">
      <header>
        <Link to="/events" className="text-sm text-muted hover:text-white">← All events</Link>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <span className="text-sm text-accent">{categoryName}</span>
          {isDemo && <DemoBadge label="Demo event, not a real fixture" />}
        </div>
        <h1 className="mt-2 text-3xl font-bold">{event.title}</h1>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-muted">
          <p className="flex items-center gap-2"><MapPin className="size-4" aria-hidden /> {venue.name}, {venue.city}</p>
          <p className="flex items-center gap-2"><CalendarDays className="size-4" aria-hidden /> {formatDate(event.startsAt)} · {formatTime(event.startsAt)} IST</p>
        </div>
      </header>

      {has3D ? (
        <Suspense fallback={<div className="h-[70vh] rounded-xl border border-line bg-panel" />}>
          <VenueViewer eventId={event.id} venueId={venue.id} tiers={event.tiers} isDemo={isDemo} />
        </Suspense>
      ) : (
        <div className="flex aspect-[21/9] flex-col items-center justify-center rounded-xl border border-dashed border-line bg-panel text-center">
          <Box className="size-10 text-court" aria-hidden />
          <p className="mt-3 font-semibold">3D view for this venue is coming soon</p>
          <Link to="/events/demo-basketball-chennai" className="mt-1 text-sm text-accent hover:underline">
            Try the basketball showcase at JN Indoor Stadium, Chennai
          </Link>
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
        <div>
          <p className="max-w-prose">{event.description}</p>
          <h2 className="mt-8 text-xl font-semibold">Ticket prices</h2>
          {isDemo && <p className="mt-1 text-sm text-amber-300">Sample prices for the demo, not real listings.</p>}
          <table className="mt-4 w-full text-left text-sm">
            <thead className="text-muted">
              <tr><th className="pb-2 font-normal">Tier</th><th className="pb-2 text-right font-normal">Price (excl. GST and fees)</th></tr>
            </thead>
            <tbody>
              {event.tiers.map((t) => (
                <tr key={t.name} className="border-t border-line">
                  <td className="py-3">{t.name}</td>
                  <td className="py-3 text-right font-semibold">{formatINR(t.pricePaise)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <aside className="h-fit rounded-xl border border-line bg-panel p-5">
          <h2 className="font-semibold">About the venue</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <Fact label="Capacity" value={formatNumber(venue.capacity)} note={venue.capacityNote} />
            <Fact label="Playing area" value={venue.playingArea} />
            <Fact label="Ends" value={venue.ends?.join(' · ')} />
            <Fact label="Hospitality" value={venue.hospitality} />
            <Fact label="Operator" value={venue.operator} />
          </dl>
          <div className="mt-5"><SourceLink url={venue.sourceUrl} checkedAt={venue.checkedAt} /></div>
        </aside>
      </div>
    </div>
  )
}

function Fact({ label, value, note }: { label: string; value?: string | null; note?: string | null }) {
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd>{value ?? <span className="text-muted">Not published</span>}</dd>
      {note && <dd className="text-xs text-muted">{note}</dd>}
    </div>
  )
}
