import { describe, expect, it } from 'vitest'
import { hash01, superellipse } from './geometry'
import { mockStatus } from './status'

describe('venue3d helpers', () => {
  it('hash01 is stable and in range', () => {
    expect(hash01('L1-C-D-12')).toBe(hash01('L1-C-D-12'))
    for (const s of ['a', 'b', 'seat-1', 'seat-2']) {
      const h = hash01(s)
      expect(h).toBeGreaterThanOrEqual(0)
      expect(h).toBeLessThan(1)
    }
  })
  it('mock status is the same on every call', () => {
    expect(mockStatus('ev', 'L1-A-A-1', 'Lower')).toBe(mockStatus('ev', 'L1-A-A-1', 'Lower'))
  })
  it('books roughly the configured share of seats', () => {
    let booked = 0
    for (let i = 0; i < 4000; i++) if (mockStatus('ev', `seat-${i}`, 'Lower') === 'booked') booked++
    expect(booked / 4000).toBeGreaterThan(0.2)
    expect(booked / 4000).toBeLessThan(0.3)
  })
  it('superellipse hits the axis end points', () => {
    const [x, z] = superellipse(20, 10, 3, 0)
    expect(x).toBeCloseTo(20)
    expect(z).toBeCloseTo(0)
  })
})
