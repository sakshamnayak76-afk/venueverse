import { Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import EventCard from '../components/EventCard'
import { ErrorNote, Loading } from '../components/Feedback'
import type { Category, EventSummary, Venue } from '../lib/api'
import { useApi } from '../lib/useApi'

// Filters live in the URL (?category=cricket&city=Kolkata&q=derby) so links can be shared.
// The backend does the filtering: GET /api/v1/events?category=&city=&q=
export default function Events() {
  const [params, setParams] = useSearchParams()
  const category = params.get('category') ?? ''
  const city = params.get('city') ?? ''
  const [search, setSearch] = useState(params.get('q') ?? '')

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  // Wait until typing pauses, then put the search text in the URL (which triggers a new fetch).
  useEffect(() => {
    const t = setTimeout(() => {
      const q = search.trim()
      if ((params.get('q') ?? '') === q) return
      const next = new URLSearchParams(params)
      if (q) next.set('q', q)
      else next.delete('q')
      setParams(next, { replace: true })
    }, 300)
    return () => clearTimeout(t)
  }, [search, params, setParams])

  const query = new URLSearchParams()
  if (category) query.set('category', category)
  if (city) query.set('city', city)
  if (params.get('q')) query.set('q', params.get('q')!)
  const events = useApi<EventSummary[]>(`/events?${query}`)
  const categories = useApi<Category[]>('/categories')
  const venues = useApi<Venue[]>('/venues')
  const cities = [...new Set(venues.data?.map((v) => v.city))].sort()

  const select = 'rounded-lg border border-line bg-panel px-3 py-2 text-sm'

  return (
    <div>
      <h1 className="text-3xl font-bold">Events</h1>

      <div className="mt-6 flex flex-wrap gap-3">
        <label className="relative flex-1 basis-64">
          <span className="sr-only">Search events</span>
          <Search className="absolute left-3 top-2.5 size-4 text-muted" aria-hidden />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by event or venue" className={`${select} w-full pl-9`} />
        </label>
        <select aria-label="Category" value={category} onChange={(e) => update('category', e.target.value)} className={select}>
          <option value="">All categories</option>
          {categories.data?.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </select>
        <select aria-label="City" value={city} onChange={(e) => update('city', e.target.value)} className={select}>
          <option value="">All cities</option>
          {cities.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {events.error ? <ErrorNote error={events.error} /> : events.loading && !events.data ? <Loading /> : (
        <>
          <p className="mt-4 text-sm text-muted">{events.data?.length ?? 0} event{events.data?.length === 1 ? '' : 's'}</p>
          {events.data?.length ? (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {events.data.map((e) => <EventCard key={e.id} event={e} />)}
            </div>
          ) : (
            <p className="mt-10 text-center text-muted">No events match these filters.</p>
          )}
        </>
      )}
    </div>
  )
}
