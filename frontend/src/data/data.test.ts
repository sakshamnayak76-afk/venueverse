import { describe, expect, it } from 'vitest'
import { events } from './events'
import { venueById, venues } from './venues'

describe('seed data rules (blueprint section 2A)', () => {
  it('every venue has a source and a checked date', () => {
    for (const v of venues) {
      expect(v.sourceUrl).toMatch(/^https:\/\//)
      expect(v.checkedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    }
  })
  it('every event points at a real venue', () => {
    for (const e of events) expect(venueById[e.venueId]).toBeDefined()
  })
  it('every event is marked demo until real listings are added', () => {
    for (const e of events) expect(e.sourceType).toBe('demo')
  })
  it('prices are whole paise', () => {
    for (const e of events) for (const t of e.tiers) expect(Number.isInteger(t.pricePaise)).toBe(true)
  })
})
