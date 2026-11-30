// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest'
import { conditions } from './analyze.mts'

/**
 * `paper/gen-tables.mts` builds every read-side table out of this function, so whatever it scores with
 * is what the paper cites. The rows on disk carry a `got` vector written by the scorer that was current
 * at collection time; the fingerprint stamped on a table names the scorer that is current now. Those
 * two must not be allowed to disagree quietly.
 */
const row = (raw: string, expected: string[], got: boolean[]): any => ({
  model: 'M',
  block: 'protocol',
  arm: 'cs',
  lang: 'zh',
  corpus: 'cs',
  qstyle: 'natural',
  format: 'nobj',
  item: 0,
  depth: 1,
  rep: 0,
  facts: expected.length,
  expected,
  raw,
  got,
  correct: got.filter(Boolean).length,
})

describe('conditions() scores with the current scorer, not the stored one', () => {
  it('re-grades from the stored raw text when the two disagree', () => {
    // collected before `answer-score.mts` stripped a terminator the model mirrored out of the prompt:
    // the stored vector says wrong, the current scorer says right, and the raw text is the evidence
    const rows = [row('Q1: 柏林！', ['柏林'], [false])]
    const [cond] = conditions(rows, 'protocol', 'cs', 'nobj')
    expect(cond!.cells[0]!.acc).toBe(100)
    expect(cond!.cells[0]!.noans).toBe(0)
  })

  it('leaves rows with no raw text on their stored numbers', () => {
    const r = row('', ['柏林'], [true])
    delete r.raw
    const [cond] = conditions([r], 'protocol', 'cs', 'nobj')
    expect(cond!.cells[0]!.acc).toBe(100)
  })

  it('does not rescue a genuinely wrong answer', () => {
    const rows = [row('Q1: 维也纳！', ['柏林'], [false])]
    const [cond] = conditions(rows, 'protocol', 'cs', 'nobj')
    expect(cond!.cells[0]!.acc).toBe(0)
  })
})
