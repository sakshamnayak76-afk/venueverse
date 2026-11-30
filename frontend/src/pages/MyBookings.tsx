import { Ticket } from 'lucide-react'
import { Link } from 'react-router'
import { ErrorNote, Loading } from '../components/Feedback'
import SignInForm from '../components/SignInForm'
import type { BookingSummary } from '../lib/api'
import { useAuth } from '../lib/auth'
import { formatDate, formatINR, formatTime } from '../lib/format'
import { useApi } from '../lib/useApi'

export default function MyBookings() {
  const { user, ready } = useAuth()
  const { data, error, loading } = useApi<BookingSummary[]>(user ? '/me/bookings' : null)

  if (!ready) return <Loading />
  if (!user)
    return (
      <div className="mx-auto max-w-sm">
        <h1 className="text-3xl font-bold">My tickets</h1>
        <p className="mt-2 text-muted">Sign in to see your bookings.</p>
        <div className="mt-6 rounded-xl border border-line bg-panel p-5"><SignInForm /></div>
      </div>
    )
  if (error) return <ErrorNote error={error} />
  if (loading || !data) return <Loading />

  return (
    <div>
      <h1 className="text-3xl font-bold">My tickets</h1>
      {data.length === 0 ? (
        <p className="mt-6 text-muted">No bookings yet. <Link to="/events" className="text-accent hover:underline">Find an event</Link></p>
      ) : (
        <ul className="mt-6 space-y-3">
          {data.map((b) => (
            <li key={b.code}>
              <Link to={`/bookings/${b.code}`} className="flex flex-wrap items-center gap-4 rounded-xl border border-line bg-panel p-4 transition hover:border-accent/60">
                <Ticket className="size-6 text-accent" aria-hidden />
                <div className="flex-1">
                  <p className="font-semibold">{b.eventTitle}</p>
                  <p className="text-sm text-muted">{b.venueName}, {b.city} · {formatDate(b.startsAt)} · {formatTime(b.startsAt)}</p>
                </div>
                <div className="text-right text-sm">
                  <p className="font-mono">{b.code}</p>
                  <p className="text-muted">{b.seatCount} seat{b.seatCount > 1 ? 's' : ''} · {formatINR(b.totalPaise)}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
