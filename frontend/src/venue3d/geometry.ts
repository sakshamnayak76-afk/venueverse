// Pure maths shared by the bowl mesh and tests. Must match venues/generators/bowl.py.

/** Point on the superellipse |x/a|^n + |z/b|^n = 1 at parameter t (radians). */
export function superellipse(a: number, b: number, n: number, t: number): [number, number] {
  const c = Math.cos(t)
  const s = Math.sin(t)
  return [a * Math.sign(c) * Math.abs(c) ** (2 / n), b * Math.sign(s) * Math.abs(s) ** (2 / n)]
}

/** Small, fast, deterministic hash of a string to a number in [0, 1). */
export function hash01(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) / 4294967296
}
