// The four feature switches: what each one changes, and that the default is the existing behaviour.
import { describe, expect, it } from 'vitest'
import { NObjParseNext } from '../src/nobj-parse'

const RECORD = {
  type: 'object',
  additionalProperties: false,
  properties: { capital: { type: 'string' }, language: { type: 'string' } },
}
const OPEN = { type: 'object', additionalProperties: true }

describe('keyNames: label matching', () => {
  const schema = { type: 'object', properties: { official_language: { type: 'string', name: 'Official language' } } }

  it('normalized (the full default) binds the declared display label', async () => {
    expect(await NObjParseNext('Official language: Italian', schema)).toEqual({ official_language: 'Italian' })
  })

  it('the declared display name is bound byte for byte, and nothing looser (I-32)', async () => {
    // core-0.1 buys exactly one form: the name the Schema prints. Case and separators stay strict.
    const coreDefault = await NObjParseNext('Official language: Italian', schema, { profile: 'core-0.1' })
    expect(coreDefault).toEqual({ official_language: 'Italian' })
    expect(await NObjParseNext('official language: Italian', schema, { profile: 'core-0.1' }))
      .not.toHaveProperty('official_language')
    // no form at all: the canonical key only, and the printed name becomes an undeclared key
    expect(await NObjParseNext('Official language: Italian', schema, { profile: 'core-0.1', keyNames: false }))
      .not.toHaveProperty('official_language')
  })
})

describe('boundaries: where a value stops (D17)', () => {
  const text = 'capital: Berlin\npopulation in millions: 12\nlanguage: Italian'
  const AB = { type: 'object', properties: { A: { type: 'string' }, B: { type: 'string' } } }

  it('any-field-line is the full default: an undeclared key line ends the value', async () => {
    // the schema still decides retention: here it says no, so the key is dropped (and reported)
    expect(await NObjParseNext(text, RECORD)).toEqual({ capital: 'Berlin', language: 'Italian' })
    expect(await NObjParseNext(text, OPEN)).toEqual({ capital: 'Berlin', 'population in millions': 12, language: 'Italian' })
  })

  it('declared-only is the compatibility arm: it glues the undeclared line onto the previous value', async () => {
    const closed = await NObjParseNext(text, RECORD, { boundaries: 'declared-only' })
    expect(String(closed.capital)).toContain('population in millions')
  })

  it('core-0.1 has the same boundary rule whatever the line position (examples 12/13/14)', async () => {
    const before = { type: 'object', properties: { A: { type: 'string' } } }
    expect(await NObjParseNext('Zzz: noise\nA: one', before, { profile: 'core-0.1' })).toEqual({ Zzz: 'noise', A: 'one' })
    expect(await NObjParseNext('A: one\nZzz: noise\nB: two', AB, { profile: 'core-0.1' })).toEqual({
      A: 'one',
      Zzz: 'noise',
      B: 'two',
    })
  })

  it('a continuation line that is not field-shaped still continues the value', async () => {
    const parsed = await NObjParseNext('capital: Berlin\n  and Brandenburg\nlanguage: Italian', RECORD)
    expect(parsed.capital).toBe('Berlin\nand Brandenburg')
  })

  it('a list-marker line is a member in core-0.1 and formatting in full (D8 vs D12)', async () => {
    const schema = { type: 'object', properties: { Note: { type: 'string' }, Year: { type: 'integer' } } }
    const text = 'Note: figures below\n*   **Members**: x\n*   **Year**: 2024'
    // core keeps bytes and reads the marker as a member: the line stays part of the value above it
    expect(await NObjParseNext(text, schema, { profile: 'core-0.1' })).toEqual({ Note: 'figures below\n*   **Members**: x', Year: 2024 })
    // full unwraps the emphasized label behind the marker, so the same bytes are a field line
    expect(await NObjParseNext(text, schema)).toEqual({ Note: 'figures below', Members: 'x', Year: 2024 })
  })
})

describe('fences', () => {
  const text = '```yaml\ncapital: Berlin\nlanguage: Italian\n```'

  it('extract (the default) reads through a fence a model adds by habit', async () => {
    expect(await NObjParseNext(text, RECORD)).toEqual({ capital: 'Berlin', language: 'Italian' })
    // field lines stay readable either way: the switch is about the markers, not about guessing
    expect(await NObjParseNext(text, RECORD, { fences: 'off' })).toMatchObject({ capital: 'Berlin' })
  })

  it('off leaves the fence markers in the text: a fenced JSON block is no longer repaired', async () => {
    expect(await NObjParseNext('```json\n{"capital": "Berlin"}\n```', OPEN)).toEqual({ capital: 'Berlin' })
    expect(await NObjParseNext('```json\n{"capital": "Berlin"}\n```', OPEN, { fences: 'off' })).toEqual({})
  })

  it('off also keeps the markers inside a value, which is the point of the switch', async () => {
    const schema = { type: 'object', properties: { Note: { type: 'string' } } }
    const text2 = '```yaml\nNote: |\n  line one\n```'
    expect(await NObjParseNext(text2, schema)).toEqual({ Note: 'line one\n' })
    expect(String((await NObjParseNext(text2, schema, { fences: 'off' })).Note)).toContain('```')
  })
})

describe('pseudoJson', () => {
  const text = '{"capital": "Berlin", "language": "Italian"}'

  it('repair (the default) reads JSON-shaped model output', async () => {
    expect(await NObjParseNext(text, RECORD)).toEqual({ capital: 'Berlin', language: 'Italian' })
  })

  it('off parses it as NObj text instead, so it must not be read as JSON', async () => {
    const parsed = await NObjParseNext(text, RECORD, { pseudoJson: 'off' })
    expect(parsed).not.toEqual({ capital: 'Berlin', language: 'Italian' })
  })
})
