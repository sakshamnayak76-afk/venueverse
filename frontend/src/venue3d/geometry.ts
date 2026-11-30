// Pure maths shared by the bowl mesh and tests. Must match venues/generators/bowl.py.

/** Point on the superellipse |x/a|^n + |z/b|^n = 1 at parameter t (radians). */
export function superellipse(a: number, b: number, n: number, t: number): [number, number] {
  const c = Math.cos(t)
  const s = Math.sin(t)
  return [a * Math.sign(c) * Math.abs(c) ** (2 / n), b * Math.sign(s) * Math.abs(s) ** (2 / n)]
}
