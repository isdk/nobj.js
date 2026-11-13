// SPDX-License-Identifier: Apache-2.0
/**
 * What one tolerance step did to one row.
 *
 * Success rate alone cannot answer C2, because leniency is not free: opening a switch can recover a
 * field (gain), change a value (change), or eat a field (loss). The ablation probe already measured
 * that the strictest profile beats the most tolerant one on writer-side recall, and a "parsed %"
 * column cannot show WHY. This module keeps the sign.
 *
 * Fields are matched the way a reader matches them (`keyNorm` from the shared scorer), so a
 * tolerance that only cleans a key (`keyNames: normalized`) is not double-counted as loss + gain.
 */
import type { LeafMap } from '../model-write/readers.mts'
// the shared scorer's own notions of "same field" and "same value" — not re-derived here
import { keyNorm, litEq } from '../model-write/field-score.mts'

export interface RungDiff {
  gained: string[]
  lost: string[]
  changed: Array<{ key: string; from: string; to: string }>
  /** fields present on both rungs with the same value: untouched by this step */
  same: string[]
}

function byNorm(map: LeafMap | null): Map<string, { key: string; value: string }> {
  const out = new Map<string, { key: string; value: string }>()
  for (const [k, v] of Object.entries(map ?? {})) out.set(keyNorm(k), { key: k, value: v })
  return out
}

export function diffRungs(prev: LeafMap | null, cur: LeafMap | null): RungDiff {
  const a = byNorm(prev)
  const b = byNorm(cur)
  const diff: RungDiff = { gained: [], lost: [], changed: [], same: [] }
  for (const [norm, { key, value }] of b) {
    const before = a.get(norm)
    if (!before) diff.gained.push(key)
    else if (!litEq(before.value, value)) diff.changed.push({ key, from: before.value, to: value })
    else diff.same.push(key)
  }
  for (const [norm, { key }] of a) if (!b.has(norm)) diff.lost.push(key)
  return diff
}

export interface GoldEffect {
  /** gold fields this step made literally correct */
  helped: string[]
  /** gold fields this step made literally wrong */
  hurt: string[]
}

const hitsGold = (map: LeafMap | null, label: string, want: string) =>
  Object.entries(map ?? {}).some(([k, v]) => keyNorm(k) === keyNorm(label) && litEq(want, v))

export function goldEffect(prev: LeafMap | null, cur: LeafMap | null, gold: Record<string, string>): GoldEffect {
  const e: GoldEffect = { helped: [], hurt: [] }
  for (const [label, want] of Object.entries(gold)) {
    const before = hitsGold(prev, label, want)
    const after = hitsGold(cur, label, want)
    if (!before && after) e.helped.push(label)
    if (before && !after) e.hurt.push(label)
  }
  return e
}

export interface Tally {
  rows: number
  gained: number
  lost: number
  changed: number
  helped: number
  hurt: number
}

export function tallyDiffs(steps: Array<{ diff: RungDiff; effect: GoldEffect }>): Tally {
  const t: Tally = { rows: steps.length, gained: 0, lost: 0, changed: 0, helped: 0, hurt: 0 }
  for (const s of steps) {
    t.gained += s.diff.gained.length
    t.lost += s.diff.lost.length
    t.changed += s.diff.changed.length
    t.helped += s.effect.helped.length
    t.hurt += s.effect.hurt.length
  }
  return t
}
