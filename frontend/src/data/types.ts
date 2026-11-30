export type CategorySlug = 'cricket' | 'football' | 'concert' | 'indoor'

export type Category = {
  slug: CategorySlug
  name: string
  tagline: string
}

/** How trustworthy a value is (see blueprint section 2A). */
export type SourceType = 'verified' | 'derived' | 'listing' | 'demo'

export type Venue = {
  id: string
  name: string
  city: string
  state: string
  kind: 'cricket' | 'football' | 'multi' | 'indoor'
  capacity: number
  /** Extra context when sources disagree on capacity. */
  capacityNote?: string
  playingArea?: string
  ends?: string[]
  hospitality?: string
  operator: string
  sourceUrl: string
  checkedAt: string // ISO date the source was read
}

export type PriceTier = {
  name: string
  pricePaise: number // money is always whole paise, never floats
}

export type EventItem = {
  id: string
  title: string
  category: CategorySlug
  venueId: string
  startsAt: string // ISO with +05:30 offset
  description: string
  tiers: PriceTier[]
  /** 'demo' = invented for the portfolio; never shown as a real fixture. */
  sourceType: SourceType
}
