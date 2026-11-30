import { describe, expect, it } from 'vitest'
import { formatINR, formatNumber, formatTime } from './format'

describe('Indian formatting', () => {
  it('formats paise as rupees with Indian grouping', () => {
    expect(formatINR(12345600)).toBe('₹1,23,456')
  })
  it('groups large numbers in lakhs', () => {
    expect(formatNumber(132000)).toBe('1,32,000')
  })
  it('shows times in IST', () => {
    expect(formatTime('2027-04-04T14:00:00Z')).toMatch(/7:30/)
  })
})
