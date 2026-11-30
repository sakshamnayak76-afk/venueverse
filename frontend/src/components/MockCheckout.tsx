import { FlaskConical } from 'lucide-react'
import type { Order } from '../lib/api'
import { formatINR } from '../lib/format'

/** Stand-in for Razorpay's window while no Razorpay test keys are configured. Moves no money. */
export default function MockCheckout({ order, busy, onPay, onCancel }: { order: Order; busy: boolean; onPay: () => void; onCancel: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-labelledby="mock-title">
      <div className="w-full max-w-sm rounded-xl border border-line bg-panel p-6">
        <p className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-xs text-amber-300">
          <FlaskConical className="size-3.5" aria-hidden /> Test checkout, no real money
        </p>
        <h2 id="mock-title" className="mt-4 text-lg font-semibold">Pay {formatINR(order.amountPaise)}</h2>
        <p className="mt-1 text-sm text-muted">{order.description}</p>
        <p className="mt-4 text-xs text-muted">
          This dialog stands in for Razorpay until you add Razorpay test keys. Order {order.orderId}.
        </p>
        <div className="mt-6 flex gap-3">
          <button onClick={onCancel} disabled={busy} className="flex-1 rounded-lg border border-line py-2.5 text-sm">Cancel</button>
          <button onClick={onPay} disabled={busy} className="flex-1 rounded-lg bg-accent py-2.5 text-sm font-semibold text-ink hover:brightness-110 disabled:opacity-60">
            {busy ? 'Paying…' : 'Pay now'}
          </button>
        </div>
      </div>
    </div>
  )
}
