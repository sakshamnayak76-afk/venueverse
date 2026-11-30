// Types for the VenueVerse API (/api/v1) and a tiny fetch helper.
// The backend sends camelCase JSON; these types mirror backend/app/schemas.py.

export type CategorySlug = 'cricket' | 'football' | 'concert' | 'indoor'

export type Category = { slug: CategorySlug; name: string; tagline: string }

export type Venue = {
  id: string
  name: string
  city: string
  state: string
  kind: 'cricket' | 'football' | 'multi' | 'indoor'
  capacity: number
  capacityNote: string | null
  playingArea: string | null
  ends: string[] | null
  hospitality: string | null
  operator: string
  sourceUrl: string
  sourceType: string
  checkedAt: string
  hasLayout: boolean // true when a 3D seat layout exists
}

export type PriceTier = { name: string; pricePaise: number }

export type EventSummary = {
  id: string
  title: string
  category: CategorySlug
  venueId: string
  venueName: string
  city: string
  startsAt: string
  fromPricePaise: number
  sourceType: 'demo' | 'listing'
}

export type EventDetail = EventSummary & {
  description: string
  sourceUrl: string | null
  tiers: PriceTier[]
  venue: Venue
}

export type Availability = { eventId: string; total: number; available: number; booked: number[] }

export type User = { id: string; name: string; email: string; role: string }

export type HoldSeat = { seq: number; section: string; row: string; number: number; tier: string; pricePaise: number }
export type Hold = {
  id: string
  eventId: string
  status: string
  totalPaise: number
  expiresAt: string
  seats: HoldSeat[]
}

export class ApiError extends Error {
  status: number
  code?: string
  seats: number[]
  constructor(status: number, message: string, code?: string, seats: number[] = []) {
    super(message)
    this.status = status
    this.code = code
    this.seats = seats
  }
}

// ---- Sign-in token (kept in localStorage so a reload keeps you signed in) ----
const TOKEN_KEY = 'venueverse.token'
export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}
export function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    // Storage blocked (private mode): you stay signed in until the tab closes.
  }
}

async function request<T>(method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const headers: Record<string, string> = {}
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const res = await fetch(`/api/v1${path}`, { method, headers, signal, body: body === undefined ? undefined : JSON.stringify(body) })
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    const d = data.detail
    if (d && typeof d === 'object' && !Array.isArray(d)) throw new ApiError(res.status, d.message, d.code, d.seats)
    const msg = typeof d === 'string' ? d : Array.isArray(d) ? d[0]?.msg : undefined
    throw new ApiError(res.status, msg ?? `Request failed (${res.status})`)
  }
  return (res.status === 204 ? null : await res.json()) as T
}

export const getJSON = <T>(path: string, signal?: AbortSignal) => request<T>('GET', path, undefined, signal)
export const postJSON = <T>(path: string, body: unknown) => request<T>('POST', path, body)
export const deleteJSON = (path: string) => request<null>('DELETE', path)
