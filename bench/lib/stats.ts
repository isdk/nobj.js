// SPDX-License-Identifier: Apache-2.0
/** Wilson 95% interval for a proportion, rendered as "p±hw" in percent. */
export function wilsonStr(k: number, n: number): string {
  if (!n) return '-'
  const z = 1.96, p = k / n, den = 1 + z * z / n
  const c = (p + z * z / (2 * n)) / den
  const hw = z * Math.sqrt((p * (1 - p) + z * z / (4 * n)) / n) / den
  return `${(100 * p).toFixed(1)}±${(100 * hw).toFixed(1)}`
}

export function slope(xs: number[], ys: number[]): number | null {
  if (xs.length < 2) return null
  const n = xs.length
  const mx = xs.reduce((a, b) => a + b, 0) / n
  const my = ys.reduce((a, b) => a + b, 0) / n
  const den = xs.reduce((a, b) => a + (b - mx) ** 2, 0)
  if (!den) return null
  return xs.reduce((a, b, i) => a + (b - mx) * (ys[i] - my), 0) / den
}

/** McNemar on paired binary outcomes; normal approximation on discordant pairs */
export function mcNemar(a: boolean[], b: boolean[]): { b_only: number; c_only: number; z: number | null; note: string } {
  let b_only = 0, c_only = 0
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (a[i] && !b[i]) b_only++
    else if (!a[i] && b[i]) c_only++
  }
  const n = b_only + c_only
  if (!n) return { b_only, c_only, z: null, note: 'no discordant pairs' }
  const z = (b_only - c_only) / Math.sqrt(n)
  return { b_only, c_only, z, note: Math.abs(z) >= 2.58 ? 'p<0.01' : Math.abs(z) >= 1.96 ? 'p<0.05' : Math.abs(z) >= 1.64 ? 'p<0.10' : 'n.s.' }
}
