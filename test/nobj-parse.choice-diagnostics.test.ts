/**
 * I-47: a choice the reader makes between declared alternatives is a correction, and a correction
 * that leaves no record is the failure mode ruling D13 exists to prevent.
 *
 * `oneOf` / `anyOf` (and a Schema that lists types as an array) make the reader pick a candidate
 * before it parses anything. Two of the grounds it picks on are guesses: the null-word shortcut, and
 * the fallback that takes the first candidate because none of them matched — the second one invents a
 * shape, which is why `V: banana` under `[object, null]` came back as `{}` with nothing said about it.
 * A declared `type: 'null'` discards whatever text the field carried; that also gets a record.
 */
import { describe, expect, it } from 'vitest'
import { NObjParseNext } from '../src/nobj-parse'
import type { NObjDiagnostic } from '../src/options'

const host = (candidateSchema: unknown) =>
  ({ type: 'object', properties: { V: candidateSchema } }) as const

const nullAndObject = host({
  oneOf: [{ type: 'null' }, { type: 'object', properties: { a: { type: 'string' } } }],
})
const objectThenNull = host({
  oneOf: [{ type: 'object', properties: { a: { type: 'string' } } }, { type: 'null' }],
})
const stringThenObject = host({
  oneOf: [{ type: 'string' }, { type: 'object', properties: { a: { type: 'string' } } }],
})
const numberThenString = host({ oneOf: [{ type: 'integer' }, { type: 'string' }] })
const arrayAndObject = host({
  oneOf: [{ type: 'array', items: { type: 'string' } }, { type: 'object', properties: { a: { type: 'string' } } }],
})

function collect(profile: 'full' | 'core-0.1' = 'full') {
  const seen: NObjDiagnostic[] = []
  return {
    seen,
    options: { profile, onDiagnostic: (d: NObjDiagnostic) => { seen.push(d) } },
  }
}
const choices = (seen: NObjDiagnostic[]) =>
  seen.filter(d => d.code === 'candidate_choice') as Array<Extract<NObjDiagnostic, { code: 'candidate_choice' }>>

describe('a speculative choice is reported with its ground', () => {
  it('the null-word shortcut says so', async () => {
    const c = collect()
    expect(await NObjParseNext('V: None', nullAndObject, c.options)).toEqual({ V: null })
    expect(choices(c.seen).map(d => [d.chosen, d.why])).toEqual([['null', 'null_word']])
  })

  it('a structural match is reported too, so the record does not depend on a guess happening', async () => {
    const c = collect()
    expect(await NObjParseNext('V:\n  a: 1', objectThenNull, c.options)).toEqual({ V: { a: '1' } })
    expect(choices(c.seen).map(d => [d.chosen, d.why])).toEqual([['object', 'key_lines']])
  })

  it('the fallback that invents a shape is the loudest case, not a silent one', async () => {
    const c = collect()
    // no candidate matched: the reader took the first one and built an empty object out of nothing
    expect(await NObjParseNext('V: banana', objectThenNull, c.options)).toEqual({ V: {} })
    expect(choices(c.seen).map(d => [d.chosen, d.why])).toEqual([['object', 'no_candidate']])
  })

  it('falling back to a string candidate is its own ground, not a match', async () => {
    const c = collect()
    expect(await NObjParseNext('V: banana', stringThenObject, c.options)).toEqual({ V: 'banana' })
    expect(choices(c.seen).map(d => [d.chosen, d.why])).toEqual([['string', 'string_fallback']])
  })

  it('a scalar candidate won on its value shape, and the alternatives on offer are named', async () => {
    const c = collect()
    expect(await NObjParseNext('V: 42', numberThenString, c.options)).toEqual({ V: 42 })
    const [d] = choices(c.seen)
    expect([d.chosen, d.why]).toEqual(['integer', 'scalar'])
    expect(d.alternatives).toEqual(2)
  })

  it('a list of types is the same choice, reported the same way', async () => {
    const c = collect()
    expect(await NObjParseNext('V: x', host({ type: ['integer', 'string'] }), c.options)).toEqual({ V: 'x' })
    expect(choices(c.seen).map(d => [d.chosen, d.why])).toEqual([['string', 'string_fallback']])
  })

  it('list markers are a ground of their own', async () => {
    const c = collect()
    expect(await NObjParseNext('V:\n  - a', arrayAndObject, c.options)).toEqual({ V: ['a'] })
    expect(choices(c.seen).map(d => [d.chosen, d.why])).toEqual([['array', 'markers']])
  })

  it('the choice carries the line it was made on', async () => {
    const c = collect()
    await NObjParseNext('Note: here\nV: None', nullAndObject, c.options)
    expect(choices(c.seen)[0].line).toBe(2)
  })
})

describe('a declared null type that discards text says what it discarded', () => {
  it('the text is reported, and the value stays null', async () => {
    const c = collect()
    const schema = host({ type: 'null' })
    expect(await NObjParseNext('V: banana', schema, c.options)).toEqual({ V: null })
    expect(c.seen).toEqual([
      { code: 'null_from_text', line: 1, text: 'banana', value: null },
    ])
  })

  it('an empty value is not a discarded text', async () => {
    const c = collect()
    expect(await NObjParseNext('V:', host({ type: 'null' }), c.options)).toEqual({})
    expect(c.seen).toEqual([])
  })
})

describe('the core profile reports nothing, as everywhere else', () => {
  it('no choice record on core-0.1', async () => {
    const c = collect('core-0.1')
    expect(await NObjParseNext('V: None', nullAndObject, c.options)).toEqual({ V: null })
    expect(c.seen).toEqual([])
  })
})
