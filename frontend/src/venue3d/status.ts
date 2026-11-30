import { hash01 } from './geometry'
import type { SeatStatus } from './types'

// Phase 3 has no booking backend yet, so some seats are marked booked using a stable
// pseudo-random rule (same seats every reload). Phase 6 replaces this with live data.
const BOOKED_SHARE: Record<string, number> = { Courtside: 0.45, Lower: 0.25, Upper: 0.15 }

export function mockStatus(eventId: string, seatId: string, tier: string): SeatStatus {
  return hash01(`${eventId}:${seatId}`) < (BOOKED_SHARE[tier] ?? 0.2) ? 'booked' : 'available'
}

export const MAX_SELECTION = 6

export const COLORS = {
  available: '#2f6fed',
  premium: '#f08a3c', // courtside / premium seats, like the orange suites in the Reel
  booked: '#262d40',
  selected: '#ffd166',
}
