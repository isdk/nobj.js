/**
 * Ruling D26: a member the model named and then left empty has **one** shape, and the caller's
 * `emptyValue` decides it on both channels.
 *
 * Until the repair library grew its own switch for this, the pseudo-JSON rung ignored `emptyValue`
 * entirely: `V:` on the line channel honoured the switch while `{ V: }` on the repair channel always
 * answered `""`, so which channel happened to read the bytes decided the semantics (I-25's family).
 * The library now records the member instead of guessing at it (`empty-value-created` /
 * `empty-value-dropped`), and NObj maps its own modes onto the library's three.
 *
 * One half is deliberately not settled here: `byType` asks for the empty shape the **declared type**
 * implies, and the library's switch is one setting for the whole document. That split stays open and
 * is pinned as what it is, not hidden.
 */
import { describe, expect, it } from 'vitest'
import { NObjParseNext } from '../src/nobj-parse'
import { stringifyNObj } from '../src/nobj-stringify'
import type { NObjOptions } from '../src/options'

const schema = {
  type: 'object',
  properties: { A: { type: 'string' }, B: { type: 'string' } },
} as const

const line = (emptyValue: NObjOptions['emptyValue']) => NObjParseNext('A: x\nB:', schema, { profile: 'full', emptyValue, pseudoJson: 'off' })
const repair = (emptyValue: NObjOptions['emptyValue']) =>
  NObjParseNext('{ A: x, B: }', schema, { profile: 'full', emptyValue, pseudoJson: 'repair' })

describe('an empty member answers the same way on both channels', () => {
  it('drop — the default — removes the key on both channels', async () => {
    expect(await line('drop')).toEqual({ A: 'x' })
    expect(await repair('drop')).toEqual({ A: 'x' })
  })

  it('null writes null on both channels, and the declared type does not overrule the switch', async () => {
    // `B` is declared `string`, which forbids null. The reader used to make the key disappear
    // instead; that was the reader second-guessing a switch the caller set (ruling D26). Whether a
    // null violates the contract is what the Schema layer reports.
    expect(await line('null')).toEqual({ A: 'x', B: null })
    expect(await repair('null')).toEqual({ A: 'x', B: null })
  })

  it('raw keeps the empty string on both channels', async () => {
    expect(await line('raw')).toEqual({ A: 'x', B: '' })
    expect(await repair('raw')).toEqual({ A: 'x', B: '' })
  })

  it('an empty string the model actually wrote is content, on both channels', async () => {
    expect(await NObjParseNext('A: x\nB: ""', schema, { profile: 'full', emptyValue: 'drop', pseudoJson: 'off' })).toEqual({
      A: 'x',
      B: '',
    })
    expect(await NObjParseNext('{ A: x, B: "" }', schema, { profile: 'full', emptyValue: 'drop', pseudoJson: 'repair' })).toEqual({
      A: 'x',
      B: '',
    })
  })

  it('a write cut off mid-document never reaches the rung, so the switch cannot settle it (ISSUES I-49)', async () => {
    // Measured, pinned rather than hidden. The library settles this case when asked
    // (`{ A: x, B:` -> `{ A: 'x' }` with a `truncated-candidate` flag), but NObj's gate asks only for
    // text that is bracket-delimited at both ends, so a cut-off write goes to the line channel and
    // comes back `{}` with nothing reported.
    const cut = '{ A: x, B:'
    expect(await NObjParseNext(cut, schema, { profile: 'full', emptyValue: 'null', pseudoJson: 'repair' })).toEqual({})
  })

  it('core-0.1 ignores the switch: an empty value reads as absent, and the rung is not offered', async () => {
    expect(await NObjParseNext('A: x\nB:', schema, { profile: 'core-0.1', emptyValue: 'null' })).toEqual({ A: 'x' })
  })
})

describe('the half the library cannot express yet', () => {
  it('byType still splits: the line channel shapes it by type, the rung leaves the parse\'s answer', async () => {
    const typed = {
      type: 'object',
      properties: { S: { type: 'string' }, L: { type: 'array', items: { type: 'string' } } },
    }
    expect(await NObjParseNext('S:\nL:', typed, { profile: 'full', emptyValue: 'byType', pseudoJson: 'off' })).toEqual({ S: '', L: [] })
    // Interim, pinned rather than hidden: the library settles empty members with one setting for the
    // whole document, so the per-type answer needs it to name the members it left empty (ISSUES I-48).
    expect(await NObjParseNext('{ S:, L: }', typed, { profile: 'full', emptyValue: 'byType', pseudoJson: 'repair' })).toEqual({
      S: '',
      L: '',
    })
  })
})

/**
 * The other half of ruling D26: the writer has to emit a name the reader of the **same** options
 * accepts. A null in a field whose declared type forbids null has no word in this format — the line
 * channel reads the word `null` as the text "null" there (D22) — so the mode that turns an empty
 * member into null writes the empty member back. Where the declared type does allow null, the word
 * is both writable and readable, and stays.
 */
describe('a written null is spelled where the same options can read it back', () => {
  it('null mode under a type that forbids null: the empty member, not the word', async () => {
    const text = stringifyNObj({ A: 'x', B: null }, schema, { profile: 'full', emptyValue: 'null' })
    expect(text).toBe('A: x\nB:')
    expect(await NObjParseNext(text, schema, { profile: 'full', emptyValue: 'null' })).toEqual({ A: 'x', B: null })
  })

  it('null mode under a type that allows null: the word, and it reads back as null', async () => {
    const typed = { type: 'object', properties: { A: { type: 'string' }, B: { type: ['string', 'null'] } } }
    const text = stringifyNObj({ A: 'x', B: null }, typed, { profile: 'full', emptyValue: 'null' })
    expect(text).toBe('A: x\nB: null')
    expect(await NObjParseNext(text, typed, { profile: 'full', emptyValue: 'null' })).toEqual({ A: 'x', B: null })
  })

  it('an undeclared key keeps the word, because there the reader does read null', async () => {
    const loose = { type: 'object', properties: { A: { type: 'string' } } }
    const text = stringifyNObj({ A: 'x', Anything: null }, loose, { profile: 'full', emptyValue: 'null' })
    expect(text).toBe('A: x\nAnything: null')
    expect(await NObjParseNext(text, loose, { profile: 'full', emptyValue: 'null' })).toEqual({ A: 'x', Anything: null })
  })

  it('drop and raw keep today\'s spelling, and that one does not come back (pinned interim, ISSUES I-50)', async () => {
    for (const emptyValue of ['drop', 'raw'] as const) {
      const text = stringifyNObj({ A: 'x', B: null }, schema, { profile: 'full', emptyValue })
      expect(text).toBe('A: x\nB: null')
      expect(await NObjParseNext(text, schema, { profile: 'full', emptyValue })).toEqual({ A: 'x', B: 'null' })
    }
  })
})
