import { describe, expect, it } from 'vitest'
import { superellipse } from './geometry'

describe('superellipse', () => {
  it('hits the axis end points', () => {
    const [x, z] = superellipse(20, 10, 3, 0)
    expect(x).toBeCloseTo(20)
    expect(z).toBeCloseTo(0)
    const [x2, z2] = superellipse(20, 10, 3, Math.PI / 2)
    expect(x2).toBeCloseTo(0)
    expect(z2).toBeCloseTo(10)
  })
  it('stays on the curve |x/a|^n + |z/b|^n = 1', () => {
    for (const t of [0.3, 1.1, 2.5, 4]) {
      const [x, z] = superellipse(20, 10, 3, t)
      expect(Math.abs(x / 20) ** 3 + Math.abs(z / 10) ** 3).toBeCloseTo(1)
    }
  })
})
