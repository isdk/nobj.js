// Field-label grammar (ruling D11 in `criteria/OPEN-QUESTIONS.md`): what makes a line a field.
// Two independently written implementations had diverged because the spec never said.
import { describe, expect, it } from 'vitest'
import { NObjParseNext } from '../src/nobj-parse'
import { fieldLabelOfLine, lineLooksLikeField } from '../src/field-label'

describe('fieldLabelOfLine: a label is accepted', () => {
  it.each([
    ['Capital: Berlin', 'Capital'],
    ['  Capital: Berlin', 'Capital'],
    ['Official language: Italian', 'Official language'],
    ['official_language: Italian', 'official_language'],
    ['attr_01: x', 'attr_01'],
    ['$source: contract-1', '$source'],
    ['**Official language**: Italian', 'Official language'],
    ['"Capital": "Berlin"', 'Capital'],
    ['- Capital: Berlin', 'Capital'],
    ['* Capital: Berlin', 'Capital'],
    ['## Capital: Berlin', 'Capital'],
    ['1. Capital: Berlin', 'Capital'],
    ['Capital (city): Berlin', 'Capital'],
    ['首都：柏林', '首都'],
    ['官方语言: 意大利语', '官方语言'],
    ['A:', 'A'], // an empty value is still a field
  ])('%s', (line, expected) => {
    expect(fieldLabelOfLine(line)).toBe(expected)
    expect(lineLooksLikeField(line)).toBe(true)
  })
})

describe('fieldLabelOfLine: prose is not a field', () => {
  it.each([
    'Capital:Berlin', // ASCII colon needs a space before the value
    'Capital : Berlin', // the label sits on the colon
    '14:30', // a time; a numeric-only label is never a key
    'The time is 14:30 sharp',
    'http://example.com: 5', // a label containing a URL
    'this is a long prose: value', // more than three words
    'x'.repeat(80) + ': value', // over the label length limit
    '',
    ': orphan',
  ])('%s', line => {
    expect(fieldLabelOfLine(line)).toBeNull()
    expect(lineLooksLikeField(line)).toBe(false)
  })
})

describe('the grammar is tier-independent (core-0.1 and full agree)', () => {
  const schema = { type: 'object', additionalProperties: true }

  it('accepts multi-word labels in both tiers', async () => {
    const text = 'First Name: Ada\nLast Name: Lovelace'
    const expected = { 'First Name': 'Ada', 'Last Name': 'Lovelace' }
    expect(await NObjParseNext(text, schema)).toEqual(expected)
    expect(await NObjParseNext(text, schema, { profile: 'core-0.1' })).toEqual(expected)
  })

  it('accepts full-width colons without a space in both tiers', async () => {
    for (const profile of ['full', 'core-0.1'] as const)
      expect(await NObjParseNext('首都：柏林', schema, { profile })).toEqual({ 首都: '柏林' })
  })

  it('rejects URL and time shaped lines in both tiers', async () => {
    for (const profile of ['full', 'core-0.1'] as const) {
      expect(await NObjParseNext('http://example.com: 5', schema, { profile })).toEqual({})
      expect(await NObjParseNext('14:30', schema, { profile })).toEqual({})
    }
  })
})

describe('the binding of a label is tier-dependent (D10 names the alias set, D13 puts it in full)', () => {
  const schema = { type: 'object', properties: { official_language: { type: 'string', name: 'Official language' } } }

  it('full binds the display label to the canonical key', async () => {
    expect(await NObjParseNext('Official language: Italian', schema)).toEqual({ official_language: 'Italian' })
  })

  it('core-0.1 keeps the label it was given and does not bind it', async () => {
    expect(await NObjParseNext('Official language: Italian', schema, { profile: 'core-0.1' }))
      .toEqual({ 'Official language': 'Italian' })
  })
})

describe('a colon inside a value stays part of the value', () => {
  const schema = { type: 'object', properties: { Note: { type: 'string' } } }

  // Regression guard for the grammar change: the text left on a key line after the key is removed
  // is that key's value. Scanning it again for keys invented a nested object.
  it.each(['full', 'core-0.1'] as const)('%s', async profile => {
    expect(await NObjParseNext('Note: see below: x', schema, { profile })).toEqual({ Note: 'see below: x' })
  })

  it('a continuation line is not re-keyed either', async () => {
    expect(await NObjParseNext('Note: water boils\n  at 78 degrees', schema)).toEqual({ Note: 'water boils\nat 78 degrees' })
  })
})

describe('declared keys keep tolerant matching (measured asymmetry, fl-002/fl-003)', () => {
  const schema = { type: 'object', properties: { Capital: { type: 'string' } } }

  it.each(['Capital:Berlin', 'Capital : Berlin'])('%s', async line => {
    expect(await NObjParseNext(line, schema)).toEqual({ Capital: 'Berlin' })
  })

  it('the same shapes are not fields when the key is undeclared', async () => {
    const open = { type: 'object', additionalProperties: true }
    expect(await NObjParseNext('Location:Berlin', open)).toEqual({})
    expect(await NObjParseNext('Location : Berlin', open)).toEqual({})
  })
})
