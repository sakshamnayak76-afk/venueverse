import { CalendarDays, MapPin } from 'lucide-react'
import { Link } from 'react-router'
import type { EventSummary } from '../lib/api'
import { formatDate, formatINR, formatTime } from '../lib/format'
import { DemoBadge } from './Badges'
import CategoryIcon from './CategoryIcon'

export default function EventCard({ event }: { event: EventSummary }) {
  const isDemo = event.sourceType === 'demo'
  return (
    <Link
      to={`/events/${event.id}`}
      className="group flex flex-col rounded-xl border border-line bg-panel p-5 transition hover:-translate-y-0.5 hover:border-accent/60"
    >
      <div className="flex items-center justify-between">
        <span className="flex size-9 items-center justify-center rounded-lg bg-accent-soft text-accent">
          <CategoryIcon slug={event.category} className="size-5" />
        </span>
        {isDemo && <DemoBadge />}
      </div>
      <h3 className="mt-4 text-lg font-semibold leading-snug group-hover:text-accent">{event.title}</h3>
      <p className="mt-2 flex items-center gap-1.5 text-sm text-muted">
        <MapPin className="size-4" aria-hidden /> {event.venueName}, {event.city}
      </p>
      <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
        <CalendarDays className="size-4" aria-hidden /> {formatDate(event.startsAt)} · {formatTime(event.startsAt)}
      </p>
      <p className="mt-auto pt-4 text-sm">
        <span className="text-muted">From </span>
        <span className="font-semibold">{formatINR(event.fromPricePaise)}</span>
        {isDemo && <span className="text-muted"> (sample)</span>}
      </p>
    </Link>
  )
}
