// SPDX-License-Identifier: Apache-2.0
/**
 * The ladder's numbers must come from the SAME scorer the writer bench already publishes
 * (bench/model-write/field-score.mts). Two scorers for one quantity is the drift class this repo has
 * been recording all week (conformance/ISSUES.md I-27: a report whose columns did not add up).
 * So this file only adds the ladder-specific comparison on top: paired deltas between rungs.
 */
import { describe, it, expect } from 'vitest'
import { gradeRows, recallPct, type Row } from '../model-write/field-score.mts'
import type { LeafMap, Reader } from '../model-write/readers.mts'
import { recordingReader, compareRungs } from './score.mts'

const rows: Row[] = [
  { raw: 'a', gold: { Country: 'France', Capital: 'Berlin' }, corpus: 'plain', arm: 'freeform' },
  { raw: 'b', gold: { Country: 'France', Capital: 'Berlin' }, corpus: 'plain', arm: 'freeform' },
  { raw: 'c', gold: { Country: 'France', Capital: 'Berlin' }, corpus: 'plain', arm: 'freeform' },
  { raw: 'd', gold: { Country: 'France', Capital: 'Berlin' }, corpus: 'plain', arm: 'freeform' },
]

/** fixed maps per row so the expectations below are exact */
function readerNamed(name: string, maps: Array<LeafMap | null>): Reader {
  let i = 0
  return { name, read: async () => ({ map: maps[i++] ?? null }) }
}

describe('recordingReader', () => {
  it('captures one map per row, in row order, without changing what the reader returns', async () => {
    const maps: LeafMap[][] = []
    const inner = readerNamed('x', [{ Country: 'France' }, null, { Country: 'Paris' }])
    const graded = await gradeRows(rows.slice(0, 3), [recordingReader(inner, maps)])
    expect(maps).toEqual([[{ Country: 'France' }, null, { Country: 'Paris' }]])
    const cell = [...graded.cells.values()][0]
    expect(cell.rowfail).toBe(1)
    expect(cell.fields).toBe(6)
  })
})

describe('compareRungs', () => {
  it('pairs fields, not rows: a rung that fixes three fields and breaks one is measurable', async () => {
    const maps: LeafMap[][] = []
    const strict = recordingReader(readerNamed('L1', [{ Country: 'France' }, { Country: 'France' }, { Country: 'France' }, { Country: 'France' }]), maps)
    const lenient = recordingReader(
      readerNamed('L2', [
        { Country: 'France', Capital: 'Berlin' }, // fixed Capital
        { Country: 'France', Capital: 'Berlin' }, // fixed Capital
        { Country: 'France', Capital: 'Berlin' }, // fixed Capital
        { Country: 'Germany', Capital: 'Berlin' }, // fixed Capital, corrupted Country
      ]),
      maps,
    )
    const graded = await gradeRows(rows, [strict, lenient])
    const cmp = compareRungs(graded, 'plain|freeform', 'L1', 'L2')
    expect(cmp.cell).toBe('plain|freeform')
    expect(cmp.fields).toBe(8)
    expect(cmp.recallA).toBeCloseTo(50, 6) // 4/8
    expect(cmp.recallB).toBeCloseTo(87.5, 6) // 7/8
    expect(cmp.deltaPp).toBeCloseTo(37.5, 6)
    // field-level discordant pairs: 4 gained, 1 lost
    expect({ bOnly: cmp.bOnly, cOnly: cmp.cOnly }).toEqual({ bOnly: 4, cOnly: 1 })
    expect(cmp.z).toBeCloseTo(3 / Math.sqrt(5), 6)
    // honest: 4:1 discordant pairs on 8 fields is not significant. A ladder test that claimed
    // significance on 8 fields would be the same kind of lie as a report whose columns do not add up.
    expect(cmp.note).toBe('n.s.')
  })

  it('refuses to compare rungs from different cells', () => {
    const cells = new Map([['plain|json|L1', { cell: 'plain|json', reader: 'L1' }], ['plain|freeform|L2', { cell: 'plain|freeform', reader: 'L2' }]])
    expect(() => compareRungs({ cells } as never, 'plain|json', 'L1', 'L2')).toThrow(/no cell/)
  })
})

describe('the two recall passes measure different things', () => {
  // If both passes agreed on a renamed key, the "normalization bonus" column would be arithmetic
  // decoration rather than a measurement — so this is asserted, not assumed.
  it('normalized matching credits a renamed field; exact matching does not', async () => {
    const renamed: Row[] = [{ raw: 'x', gold: { Country: 'France' }, corpus: 'plain', arm: 'freeform' }]
    // a decorated label: the shared scorer sees `Country`, an exact-name consumer does not
    const reader: Reader = { name: 'r', read: async () => ({ map: { '**Country**': 'France' } }) }
    const loose = await gradeRows(renamed, [reader])
    const strict = await gradeRows(renamed, [reader], { keyexact: true })
    expect(recallPct([...loose.cells.values()][0])).toBe(100)
    expect(recallPct([...strict.cells.values()][0])).toBe(0)
  })

  it('a genuine rename scores 0 either way, so the gap is not just "anything goes"', async () => {
    const rows: Row[] = [{ raw: 'x', gold: { Country: 'France' }, corpus: 'plain', arm: 'freeform' }]
    const reader: Reader = { name: 'r', read: async () => ({ map: { Nation: 'France' } }) }
    expect(recallPct([...(await gradeRows(rows, [reader])).cells.values()][0])).toBe(0)
    expect(recallPct([...(await gradeRows(rows, [reader], { keyexact: true })).cells.values()][0])).toBe(0)
  })
})
