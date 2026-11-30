import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import CategoryIcon from '../components/CategoryIcon'
import EventCard from '../components/EventCard'
import { ErrorNote, Loading } from '../components/Feedback'
import type { Category, EventSummary, Venue } from '../lib/api'
import { formatNumber } from '../lib/format'
import { useApi } from '../lib/useApi'

export default function Home() {
  const categories = useApi<Category[]>('/categories')
  const events = useApi<EventSummary[]>('/events')
  const venues = useApi<Venue[]>('/venues')

  const error = categories.error ?? events.error ?? venues.error
  if (error) return <ErrorNote error={error} />

  const totalSeats = venues.data?.reduce((sum, v) => sum + v.capacity, 0)

  return (
    <div className="space-y-16">
      <section className="pt-6 text-center">
        <p className="text-sm font-medium uppercase tracking-[0.2em] text-accent">The future of ticketing</p>
        <h1 className="mx-auto mt-4 max-w-3xl text-4xl font-bold leading-tight md:text-6xl">
          Pick your seat in 3D, at India&rsquo;s real stadiums
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-muted">
          Explore the venue, preview the view from your seat, and book. Cricket, football, concerts and indoor sports
          {venues.data && ` across ${venues.data.length} venues and ${formatNumber(totalSeats ?? 0)} seats`}.
        </p>
        <Link
          to="/events"
          className="mt-8 inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-3 font-semibold text-ink transition hover:brightness-110"
        >
          Browse events <ArrowRight className="size-4" aria-hidden />
        </Link>
      </section>

      <section>
        <h2 className="text-xl font-semibold">Browse by category</h2>
        {categories.loading ? <Loading /> : (
          <div className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-4">
            {categories.data?.map((c) => (
              <Link key={c.slug} to={`/events?category=${c.slug}`} className="rounded-xl border border-line bg-panel p-5 transition hover:border-accent/60">
                <CategoryIcon slug={c.slug} className="size-7 text-accent" />
                <p className="mt-4 font-semibold">{c.name}</p>
                <p className="mt-1 text-sm text-muted">{c.tagline}</p>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="flex items-end justify-between">
          <h2 className="text-xl font-semibold">Coming up</h2>
          <Link to="/events" className="text-sm text-muted hover:text-white">See all</Link>
        </div>
        {events.loading ? <Loading /> : (
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {events.data?.slice(0, 3).map((e) => <EventCard key={e.id} event={e} />)}
          </div>
        )}
      </section>
    </div>
  )
}
