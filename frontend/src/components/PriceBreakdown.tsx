import type { Breakdown } from '../lib/api'
import { formatINR } from '../lib/format'

export default function PriceBreakdown({ b, isDemo }: { b: Breakdown; isDemo: boolean }) {
  const rows: [string, number][] = [
    [`Tickets (${b.seatCount})`, b.ticketsPaise],
    ['GST on tickets', b.ticketGstPaise],
    ['Booking fee', b.bookingFeePaise],
    ['GST on booking fee', b.bookingFeeGstPaise],
  ]
  return (
    <div className="text-sm">
      <dl className="space-y-1">
        {rows.map(([label, paise]) => (
          <div key={label} className="flex justify-between text-muted">
            <dt>{label}</dt>
            <dd>{formatINR(paise)}</dd>
          </div>
        ))}
        <div className="flex justify-between border-t border-line pt-2 font-semibold">
          <dt>Total</dt>
          <dd>{formatINR(b.totalPaise)}</dd>
        </div>
      </dl>
      <p className="mt-1 text-xs text-muted">{b.note}{isDemo && ' Sample prices.'}</p>
    </div>
  )
}
