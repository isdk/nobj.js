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

  it('a write cut off mid-document reaches the rung, and the switch does not settle the cut (D28)', async () => {
    // This used to pin the bug: the gate asked only for text bracket-delimited at both ends, so a
    // cut-off write went to the line channel and came back `{}` with nothing reported. It answers the
    // members that arrived; `emptyValue: 'null'` still does not write `null` for a member the cut
    // created, and the cut itself is reported (`nobj-truncated-output.test.ts`).
    const cut = '{ A: x, B:'
    expect(await NObjParseNext(cut, schema, { profile: 'full', emptyValue: 'null', pseudoJson: 'repair' })).toEqual({ A: 'x' })
  })

  it('core-0.1 ignores the switch: an empty value reads as absent, and the rung is not offered', async () => {
    expect(await NObjParseNext('A: x\nB:', schema, { profile: 'core-0.1', emptyValue: 'null' })).toEqual({ A: 'x' })
  })
})

describe('byType settles member by member, which the library\'s one-setting switch cannot state', () => {
  const typed = {
    type: 'object',
    properties: {
      S: { type: 'string' },
      L: { type: 'array', items: { type: 'string' } },
      O: { type: 'object', properties: { K: { type: 'string' } } },
      N: { type: 'number' },
      F: { type: 'boolean' },
    },
  }

  it('the empty shape each declared type implies, on the repair channel too', async () => {
    // Ruling D27: the library names the members it was given nothing for (`emptyMembers`: path, key,
    // created), and the reader settles them with the table `byType` already uses on the line channel.
    expect(await NObjParseNext('S:\nL:\nO:', typed, { profile: 'full', emptyValue: 'byType', pseudoJson: 'off' })).toEqual({ S: '', L: [], O: {} })
    expect(await NObjParseNext('{ S:, L:, O: }', typed, { profile: 'full', emptyValue: 'byType', pseudoJson: 'repair' })).toEqual({
      S: '',
      L: [],
      O: {},
    })
  })

  it('a type with no empty shape falls back to drop on both channels', async () => {
    expect(await NObjParseNext('N:\nF:\nS: ok', typed, { profile: 'full', emptyValue: 'byType', pseudoJson: 'off' })).toEqual({ S: 'ok' })
    expect(await NObjParseNext('{ N:, F:, S: ok }', typed, { profile: 'full', emptyValue: 'byType', pseudoJson: 'repair' })).toEqual({ S: 'ok' })
  })

  it('one level down, and inside a list', async () => {
    expect(await NObjParseNext('{ O: { K: }, L: [ x, , ] }', typed, { profile: 'full', emptyValue: 'byType', pseudoJson: 'repair' })).toEqual({
      O: { K: '' },
      L: ['x', ''],
    })
  })

  it('the switch is not re-settled under the modes the library already states', async () => {
    // `drop` and `null` travel to the library as its own settings; nothing here may re-shape the answer.
    expect(await NObjParseNext('{ S:, L: }', typed, { profile: 'full', emptyValue: 'null', pseudoJson: 'repair' })).toEqual({ S: null, L: null })
    expect(await NObjParseNext('{ S:, L: }', typed, { profile: 'full', emptyValue: 'raw', pseudoJson: 'repair' })).toEqual({ S: '', L: '' })
    expect(await NObjParseNext('{ S:, L: }', typed, { profile: 'full', emptyValue: 'drop', pseudoJson: 'repair' })).toEqual({})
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

  it('drop and raw keep today\'s spelling, and that one does not come back (pinned interim)', async () => {
    for (const emptyValue of ['drop', 'raw'] as const) {
      const text = stringifyNObj({ A: 'x', B: null }, schema, { profile: 'full', emptyValue })
      expect(text).toBe('A: x\nB: null')
      expect(await NObjParseNext(text, schema, { profile: 'full', emptyValue })).toEqual({ A: 'x', B: 'null' })
    }
  })
})

/**
 * The dependency contract these rulings stand on. `@isdk/json-repair@0.3.0` **as published** repairs
 * an empty member without being asked, is not told what to make of one, and does not say which members
 * it settled: both switches here are in that release's source but not in the release on the registry.
 * NObj states both switches by name, so a build without them must not pass quietly.
 *
 * What the dependency owes is a version number, not a code change: `workspace:^` becomes
 * `^<workspace version>` at publish time, so the release that carries these switches has to carry a
 * higher number than the one already on the registry. This test is where that fails loudly if it ever
 * does not.
 */
describe('the repair library has to answer for the members it settles', () => {
  it('honours the switch, and names the members it settled', async () => {
    const { jsonRepairResult } = await import('@isdk/json-repair')
    const dropped = await jsonRepairResult('{ A: x, B: }', schema, { emptyValue: 'drop' })
    expect(dropped.value).toEqual({ A: 'x' })
    expect(dropped.flags).toContain('empty-value-dropped')
    expect(dropped.emptyMembers).toEqual([{ path: [], key: 'B', created: true }])
    const kept = await jsonRepairResult('{ A: x, B: }', schema, { emptyValue: 'keep' })
    expect(kept.emptyMembers.map(m => m.key)).toEqual(['B'])
  })
})
