import { CheckCircle2, Printer } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { ErrorNote, Loading } from '../components/Feedback'
import PriceBreakdown from '../components/PriceBreakdown'
import type { Booking } from '../lib/api'
import { useAuth } from '../lib/auth'
import { formatDate, formatINR, formatTime } from '../lib/format'
import { useApi } from '../lib/useApi'

export default function BookingDetail() {
  const { code = '' } = useParams()
  const { user, ready } = useAuth()
  const { data: b, error, loading } = useApi<Booking>(user ? `/bookings/${code}` : null)

  if (!ready || (user && (loading || (!b && !error)))) return <Loading />
  if (!user) return <p className="py-16 text-center text-muted"><Link to={`/signin?next=/bookings/${code}`} className="text-accent">Sign in</Link> to see this booking.</p>
  if (error || !b) return <ErrorNote error={error ?? new Error('Booking not found')} />

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-sm text-emerald-400"><CheckCircle2 className="size-4" aria-hidden /> Booking confirmed</p>
          <h1 className="mt-2 text-3xl font-bold">{b.eventTitle}</h1>
          <p className="mt-1 text-muted">{b.venueName}, {b.city} · {formatDate(b.startsAt)} · {formatTime(b.startsAt)} IST</p>
          <p className="mt-1 font-mono text-sm">Booking {b.code}</p>
        </div>
        <button onClick={() => window.print()} className="no-print inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm hover:border-accent">
          <Printer className="size-4" aria-hidden /> Print or save as PDF
        </button>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {b.tickets.map((t) => (
          <article key={t.id} className="ticket rounded-xl border border-line bg-panel p-5">
            <p className="text-xs uppercase tracking-widest text-accent">VenueVerse ticket</p>
            <p className="mt-2 font-semibold">{t.section}</p>
            <p className="text-sm text-muted">{t.row === 'GA' ? `Standing entry #${t.number}` : `Row ${t.row} · Seat ${t.number}`} · {t.tier}</p>
            <div className="mt-4 overflow-hidden rounded-lg bg-white p-2 [&_svg]:mx-auto [&_svg]:block [&_svg]:h-auto [&_svg]:w-full [&_svg]:max-w-56" aria-label={t.row === 'GA' ? `QR code for standing entry ${t.number}` : `QR code for row ${t.row} seat ${t.number}`}
              dangerouslySetInnerHTML={{ __html: t.qrSvg }} />
            <div className="mt-4 flex justify-between text-sm">
              <span>{t.holderName}</span>
              <span className="font-semibold">{formatINR(t.pricePaise)}</span>
            </div>
            <p className="mt-2 text-xs text-muted">{t.checkedIn ? 'Already scanned at the gate.' : 'Show this QR at the gate. Carry a photo ID.'}</p>
          </article>
        ))}
      </div>

      <section className="max-w-sm rounded-xl border border-line bg-panel p-5">
        <h2 className="mb-3 font-semibold">Payment</h2>
        <PriceBreakdown b={b.breakdown} isDemo />
      </section>
    </div>
  )
}
