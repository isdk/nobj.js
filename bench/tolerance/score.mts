// SPDX-License-Identifier: Apache-2.0
/**
 * Ladder scoring: recall numbers come from the ONE writer-side scorer the repo already publishes
 * (bench/model-write/field-score.mts). A second scorer would be a second opinion on the same
 * quantity, which is exactly how the conformance report ended up with columns that did not add up
 * (conformance/ISSUES.md I-27). What this file adds is only the ladder-specific comparison:
 * paired, per field, between neighbouring rungs.
 *
 * Pairing is per (row, gold field), so a rung that fixes three fields and breaks one is visible as
 * 3:1 rather than as "row success went up". Unpaired means would hide the sign, and the sign is the
 * result.
 */
import { recallPct, type Cell, type GradeResult } from '../model-write/field-score.mts'
import type { LeafMap, Reader } from '../model-write/readers.mts'
import { mcNemar } from '../lib/stats.mts'

/**
 * Wrap a reader so the ladder can see the leaf maps, not just the verdicts. One bucket per wrapped
 * reader, appended in row order (gradeRows walks rows outer, readers inner). Recall still comes from
 * gradeRows; the maps feed distance.mts only.
 */
export function recordingReader(inner: Reader, sink: Array<Array<LeafMap | null>>): Reader {
  const bucket: Array<LeafMap | null> = []
  sink.push(bucket)
  return {
    name: inner.name,
    read: async (text, ctx) => {
      const r = await inner.read(text, ctx)
      bucket.push(r.map ?? null)
      return r
    },
  }
}

export interface RungCompare {
  cell: string
  rungA: string
  rungB: string
  fields: number
  /** gold-field recall of each rung, percent (the writer bench's definition) */
  recallA: number
  recallB: number
  deltaPp: number
  /** fields rung B recovered that A missed */
  bOnly: number
  /** fields rung A had that rung B lost */
  cOnly: number
  z: number | null
  note: string
}

export function compareRungs(graded: Pick<GradeResult, 'cells'>, cell: string, rungA: string, rungB: string): RungCompare {
  const a = graded.cells.get(`${cell}|${rungA}`) as Cell | undefined
  const b = graded.cells.get(`${cell}|${rungB}`) as Cell | undefined
  if (!a || !b) throw new Error(`no cell ${cell} for rungs ${rungA}/${rungB} (${[...graded.cells.keys()].slice(0, 6).join(', ')} …)`)
  const m = mcNemar(a.hitVector, b.hitVector)
  const bOnly = m.c_only // A missed, B recovered
  const cOnly = m.b_only // A recovered, B lost
  const n = bOnly + cOnly
  const recallA = recallPct(a)
  const recallB = recallPct(b)
  return {
    cell,
    rungA,
    rungB,
    fields: a.fields,
    recallA,
    recallB,
    deltaPp: recallB - recallA,
    bOnly,
    cOnly,
    z: n ? (bOnly - cOnly) / Math.sqrt(n) : null,
    note: n ? (Math.abs((bOnly - cOnly) / Math.sqrt(n)) >= 2.58 ? 'p<0.01' : Math.abs((bOnly - cOnly) / Math.sqrt(n)) >= 1.96 ? 'p<0.05' : Math.abs((bOnly - cOnly) / Math.sqrt(n)) >= 1.64 ? 'p<0.10' : 'n.s.') : 'no discordant pairs',
  }
}
