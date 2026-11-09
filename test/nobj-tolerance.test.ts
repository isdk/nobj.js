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

  it('literal does not bind it, and is the core-0.1 default', async () => {
    const withSwitch = await NObjParseNext('Official language: Italian', schema, { keyNames: 'literal' })
    const coreDefault = await NObjParseNext('Official language: Italian', schema, { profile: 'core-0.1' })
    expect(withSwitch).not.toHaveProperty('official_language')
    expect(coreDefault).not.toHaveProperty('official_language')
    expect(coreDefault).toEqual(withSwitch)
  })
})

describe('boundaries: where a value stops', () => {
  const text = 'capital: Berlin\npopulation in millions: 12\nlanguage: Italian'

  it('declared-only (the default) glues the undeclared line onto the previous value', async () => {
    const parsed = await NObjParseNext(text, RECORD)
    expect(String(parsed.capital)).toContain('population in millions')
  })

  it('any-field-line ends the value, and the schema still decides retention', async () => {
    const closed = await NObjParseNext(text, RECORD, { boundaries: 'any-field-line' })
    expect(closed).toEqual({ capital: 'Berlin', language: 'Italian' }) // key dropped: additionalProperties false
    const open = await NObjParseNext(text, OPEN, { boundaries: 'any-field-line' })
    // kept, because the schema allows undeclared keys; the value is inferred like any undeclared field
    expect(open).toEqual({ capital: 'Berlin', 'population in millions': 12, language: 'Italian' })
  })

  it('a continuation line that is not field-shaped still continues the value', async () => {
    const parsed = await NObjParseNext('capital: Berlin\n  and Brandenburg\nlanguage: Italian', RECORD, { boundaries: 'any-field-line' })
    expect(parsed.capital).toBe('Berlin\nand Brandenburg')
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
