// SPDX-License-Identifier: Apache-2.0
/**
 * Key-name compliance, measured BEFORE any normalisation the parser might do.
 *
 * This is the paper's C3 quantity: how free may the model be with key names while the code still
 * lands on a declared key. Measuring it after parsing would be circular — `keyNames: 'normalized'`
 * manufactures the very compliance we are trying to count, the same failure class already recorded
 * for value scoring (conformance/ISSUES.md I-15: a score computed inside the thing it scores is not
 * evidence).
 *
 * What counts as a key is NOT re-invented here: it is the suite's own line grammar
 * (`fieldLabelOfLine`, ISSUES I-14). A bench-side regex would be a second detector drifting from the
 * first — the drift class this repo keeps recording. Decoration (`**Country**:`) is therefore
 * reported as a separate class instead of being folded into "exact": the grammar says the LABEL is
 * `Country` in every profile, while the byte string the model typed is not.
 */
import { describe, it, expect } from 'vitest'
import { rawKeys, keyOccurrences, keyCompliance } from './key-compliance.mts'

const GOLD = { Country: 'France', Capital: 'Berlin', 'Official language': 'Italian' }

describe('keyOccurrences — the keys the model actually typed', () => {
  it('reads the line channel', () => {
    expect(rawKeys('Country: France\nCapital: Berlin')).toEqual(['Country', 'Capital'])
  })

  it('reads the JSON channel when there is no line to read', () => {
    expect(rawKeys('{"Country": "France", "Capital": "Berlin"}')).toEqual(['Country', 'Capital'])
  })

  it('reads pseudo-JSON keys, which is where sloppy output lives', () => {
    expect(rawKeys('{ Country: France, "Capital": Berlin }')).toEqual(['Country', 'Capital'])
  })

  it('does not invent keys out of prose or URLs', () => {
    expect(rawKeys('Sure! Here you go.\nThe answer is 42.\nSee http://example.com/a:b')).toEqual([])
  })

  it('keeps decoration visible instead of silently cleaning it away', () => {
    // the grammar says the label is `Country`; the bytes were `**Country**`. Both facts are reported.
    expect(keyOccurrences('**Country**: France\nofficial_language: Italy')).toEqual([
      { label: 'Country', raw: '**Country**', decorated: true },
      { label: 'official_language', raw: 'official_language', decorated: false },
    ])
  })

  it('sees the key of a bulleted line but not the bullet itself', () => {
    expect(rawKeys('- Country: France\n* Capital: Berlin')).toEqual(['Country', 'Capital'])
  })

  it('keeps a restated key twice: restating is itself a failure channel', () => {
    expect(rawKeys('Country: France\nCountry: Paris')).toEqual(['Country', 'Country'])
  })
})

describe('keyCompliance — typed keys against the labels the prompt showed', () => {
  it('counts a byte-exact label as exact', () => {
    expect(keyCompliance(GOLD, 'Country: France\nCapital: Berlin\nOfficial language: Italian'))
      .toMatchObject({ typed: 3, exact: 3, normalizedOnly: 0, invented: 0, decorated: 0, missedLabels: [] })
  })

  it('counts a key that only survives label normalization as normalizedOnly', () => {
    // recoverable ONLY because `keyNames: 'normalized'` exists (`full`); `core-0.1` would not see it
    expect(keyCompliance(GOLD, 'official_language: Italy\n**Country**: France\nCapital: Berlin'))
      .toMatchObject({ typed: 3, exact: 2, normalizedOnly: 1, invented: 0, decorated: 1 })
  })

  it('counts a renamed key as invented and the gold label as missed', () => {
    expect(keyCompliance(GOLD, 'Nation: x\nCapital: Berlin\nOfficial language: Italian'))
      .toMatchObject({ typed: 3, exact: 2, normalizedOnly: 0, invented: 1, missedLabels: ['Country'] })
  })

  it('is per typed key AND per gold label: one rename covers nothing', () => {
    expect(keyCompliance({ Country: 'x' }, 'Nation: y\nNation: z'))
      .toMatchObject({ typed: 2, exact: 0, invented: 2, coveredLabels: 0, missedLabels: ['Country'] })
  })

  it('reports nothing invented when the model simply omitted a field', () => {
    expect(keyCompliance(GOLD, 'Country: France'))
      .toMatchObject({ typed: 1, exact: 1, invented: 0, coveredLabels: 1, missedLabels: ['Capital', 'Official language'] })
  })

  it('separates the decoration channel from the naming channel', () => {
    // every label is right; the model just leaned on markdown. That is a different risk.
    expect(keyCompliance(GOLD, '**Country**: France\n*Capital*: Berlin\n**Official language**: Italian'))
      .toMatchObject({ typed: 3, exact: 3, normalizedOnly: 0, invented: 0, decorated: 3 })
  })

  it('a backtick-wrapped label is not a key to the grammar at all — measured, not assumed', () => {
    // the label grammar allows emphasis markers and quotes, not backticks. A model that leans on
    // inline code for field names loses the field entirely; that belongs in the paper, not in a fix.
    expect(rawKeys('`Country`: France')).toEqual([])
  })
})
