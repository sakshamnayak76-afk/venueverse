// Starts payment for a hold. Razorpay Test Mode opens Razorpay's own checkout window;
// the "mock" provider (no keys yet) is handled by the MockCheckout dialog instead.
import { postJSON, type Order } from './api'

type RazorpayResponse = { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }
type RazorpayInstance = { open: () => void }
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance
  }
}

const SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js'

function loadRazorpay(): Promise<void> {
  if (window.Razorpay) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = SCRIPT
    s.onload = () => resolve()
    s.onerror = () => reject(new Error('Could not load Razorpay checkout. Check your internet connection.'))
    document.body.appendChild(s)
  })
}

export const createOrder = (holdId: string) => postJSON<Order>('/payments/order', { holdId })

/** Opens Razorpay Checkout; resolves with the booking code once the API has verified the payment. */
export async function payWithRazorpay(order: Order): Promise<string> {
  await loadRazorpay()
  return new Promise((resolve, reject) => {
    const rzp = new window.Razorpay!({
      key: order.keyId,
      amount: order.amountPaise,
      currency: order.currency,
      order_id: order.orderId,
      name: 'VenueVerse',
      description: order.description,
      prefill: order.prefill,
      theme: { color: '#f08a3c' },
      handler: (r: RazorpayResponse) => {
        postJSON<{ bookingCode: string }>('/payments/verify', {
          orderId: order.orderId,
          paymentId: r.razorpay_payment_id,
          signature: r.razorpay_signature,
        }).then((res) => resolve(res.bookingCode), reject)
      },
      modal: { ondismiss: () => reject(new Error('Payment cancelled.')) },
    })
    rzp.open()
  })
}

export const payWithMock = (order: Order) =>
  postJSON<{ bookingCode: string }>('/payments/mock-pay', { orderId: order.orderId }).then((r) => r.bookingCode)
