import { Search } from 'lucide-react'
import { useSearchParams } from 'react-router'
import EventCard from '../components/EventCard'
import { categories } from '../data/categories'
import { events } from '../data/events'
import type { CategorySlug } from '../data/types'
import { cities, venueById } from '../data/venues'

// Filters live in the URL (?category=cricket&city=Kolkata&q=derby) so links can be shared.
export default function Events() {
  const [params, setParams] = useSearchParams()
  const category = (params.get('category') ?? '') as CategorySlug | ''
  const city = params.get('city') ?? ''
  const q = (params.get('q') ?? '').trim().toLowerCase()

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  const shown = events
    .filter((e) => !category || e.category === category)
    .filter((e) => !city || venueById[e.venueId].city === city)
    .filter((e) => !q || `${e.title} ${venueById[e.venueId].name}`.toLowerCase().includes(q))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))

  const select = 'rounded-lg border border-line bg-panel px-3 py-2 text-sm'

  return (
    <div>
      <h1 className="text-3xl font-bold">Events</h1>

      <div className="mt-6 flex flex-wrap gap-3">
        <label className="relative flex-1 basis-64">
          <span className="sr-only">Search events</span>
          <Search className="absolute left-3 top-2.5 size-4 text-muted" aria-hidden />
          <input
            value={params.get('q') ?? ''}
            onChange={(e) => update('q', e.target.value)}
            placeholder="Search by event or venue"
            className={`${select} w-full pl-9`}
          />
        </label>
        <select aria-label="Category" value={category} onChange={(e) => update('category', e.target.value)} className={select}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </select>
        <select aria-label="City" value={city} onChange={(e) => update('city', e.target.value)} className={select}>
          <option value="">All cities</option>
          {cities.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      <p className="mt-4 text-sm text-muted">{shown.length} event{shown.length === 1 ? '' : 's'}</p>

      {shown.length ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((e) => <EventCard key={e.id} event={e} />)}
        </div>
      ) : (
        <p className="mt-10 text-center text-muted">No events match these filters.</p>
      )}
    </div>
  )
}
