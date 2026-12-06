/**
 * Shapes that the write-side bench (`bench/model-write/`, rows in `out/*.jsonl`) actually saw
 * coming back from small models. They are pinned here as *characterization* tests: each one is a
 * behaviour a published bench number depends on, so a parser change that moves the number has to
 * fail a test first instead of silently re-writing the result.
 *
 * `I-nn` is a number from the retired engineering ledger; `git log --grep='I-<id>' -p` finds the
 * account and the measurement that closed it.
 * A test that pins current behaviour which is *not* obviously intended is marked as such.
 */
import { describe, expect, it } from 'vitest'
import { NObjParseNext } from '../src/nobj-parse'
import { stringifyNObj } from '../src/nobj-stringify'

/** a schema of string fields, the shape every bench task hands the parser */
const strings = (keys: string[]) => ({
  type: 'object',
  properties: Object.fromEntries(keys.map(k => [k, { type: 'string' }])),
})

describe('JSON-shaped replies that use human key names (ruling D10: declared keys are aliases)', () => {
  it('reads a spaced key name through the JSON fast path', async () => {
    const schema = strings(['Capital', 'Official language'])
    await expect(NObjParseNext('{"Capital": "Berlin", "Official language": "Italian"}', schema))
      .resolves.toEqual({ Capital: 'Berlin', 'Official language': 'Italian' })
  })

  it('reads an underscore key name through the JSON fast path', async () => {
    const schema = strings(['Capital', 'official_language'])
    await expect(NObjParseNext('{"Capital": "Berlin", "official_language": "Italian"}', schema))
      .resolves.toEqual({ Capital: 'Berlin', official_language: 'Italian' })
  })

  it('does not depend on key order or on the JSON being on one line', async () => {
    const schema = strings(['Capital', 'Official language'])
    const oneLine = await NObjParseNext('{"Official language": "Italian", "Capital": "Berlin"}', schema)
    const pretty = await NObjParseNext('{\n"Capital": "Berlin",\n"Official language": "Italian"\n}', schema)
    expect(pretty).toEqual(oneLine)
  })

  it('keeps a comma inside a JSON value', async () => {
    const schema = strings(['Capital', 'Note'])
    await expect(NObjParseNext('{"Capital": "Berlin", "Note": "twice, in 1910 and 1963"}', schema))
      .resolves.toEqual({ Capital: 'Berlin', Note: 'twice, in 1910 and 1963' })
  })

  it('handles a 16-key object, fenced or bare', async () => {
    const keys = Array.from({ length: 16 }, (_, i) => `Key ${i}`)
    const json = JSON.stringify(Object.fromEntries(keys.map(k => [k, `v${keys.indexOf(k)}`])))
    const schema = strings(keys)
    const expected = Object.fromEntries(keys.map(k => [k, `v${keys.indexOf(k)}`]))
    await expect(NObjParseNext(json, schema)).resolves.toEqual(expected)
    await expect(NObjParseNext(['```json', json, '```'].join('\n'), schema)).resolves.toEqual(expected)
  })
})

describe('scalar-shaped values in a declared string field (rulings D4-D6)', () => {
  const schema = strings(['Continent', 'Postal', 'Contact', 'Code', 'Count'])
  const lines = ['Continent: yes', 'Postal: 0644', 'Contact: null', 'Code: N/A', 'Count: 119']
  const expected = { Continent: 'yes', Postal: '0644', Contact: 'null', Code: 'N/A', Count: '119' }

  it('keeps every hazard-looking value as the declared string', async () => {
    await expect(NObjParseNext(`${lines.join('\n')}\n`, schema)).resolves.toEqual(expected)
  })

  it('still keeps them when the whole record sits in a fence with a non-language tag', async () => {
    const fenced = ['```france', ...lines, '```'].join('\n')
    await expect(NObjParseNext(fenced, schema)).resolves.toEqual(expected)
  })
})

describe('long values a model wraps onto a second line (ruling D9: continuation bytes stay verbatim)', () => {
  const LONG = 'water boils here and the delegation arrived on 14 March and stayed'
  const schema = { type: 'object', properties: { note: { type: 'string' }, region: { type: 'string' } } }

  it('joins an unquoted model wrap back into one value', async () => {
    await expect(NObjParseNext(`note: ${LONG}\nregion: Corsica`, schema))
      .resolves.toEqual({ note: LONG, region: 'Corsica' })
  })

  it('accepts the quoted form of the same wrap', async () => {
    await expect(NObjParseNext(`note: "${LONG}"\nregion: Corsica`, schema))
      .resolves.toEqual({ note: LONG, region: 'Corsica' })
  })

  it('treats an indented continuation as part of the value', async () => {
    await expect(NObjParseNext(`note: ${LONG}\n  continued here\nregion: Corsica`, schema))
      .resolves.toEqual({ note: `${LONG}\ncontinued here`, region: 'Corsica' })
  })

  it.each([
    ['a plain long value', LONG],
    ["a value containing an apostrophe", "the blacksmith's forge behind the mill"],
    ['a value containing double quotes', 'The board calls this route "the long walk", and the sign is new.'],
  ])('round-trips %s through stringifyNObj -> NObjParseNext', async (_label, note) => {
    const value = { note, region: 'Corsica' }
    const text = await stringifyNObj(value, schema, { profile: 'full' })
    await expect(NObjParseNext(text, schema, { profile: 'full' })).resolves.toEqual(value)
  })
})

describe('what the parser refuses to guess (ruling D5)', () => {
  it('infers a multi-word key without a schema (full)', async () => {
    await expect(NObjParseNext('Official language: Italian\nCapital: Berlin', {}, { profile: 'full' }))
      .resolves.toEqual({ 'Official language': 'Italian', Capital: 'Berlin' })
  })

  it('a `---` document start does not veto schema-less inference (D16)', async () => {
    // Ungraded surface (no schema = a guess), pinned for reproducibility: a rule line is document
    // noise, not a reason to hand back the whole text as one string.
    await expect(NObjParseNext('---\ncapital: Berlin', {}, { profile: 'full' })).resolves.toEqual({
      capital: 'Berlin',
    })
  })

  it('core-0.1 with an empty schema never infers an object (ruling D5)', async () => {
    const text = 'capital: Berlin'
    await expect(NObjParseNext(text, {}, { profile: 'core-0.1' })).resolves.toBe(text)
  })
})

describe('values declared non-string are typed, not kept verbatim (I-26)', () => {
  it('an integer field comes back as a number', async () => {
    const schema = { type: 'object', properties: { n: { type: 'integer' }, region: { type: 'string' } } }
    await expect(NObjParseNext('n: 12\nregion: Corsica', schema)).resolves.toEqual({ n: 12, region: 'Corsica' })
  })
})
