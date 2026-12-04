// SPDX-License-Identifier: Apache-2.0
/**
 * The boundary written **inside** a label is a spelling of the name, not a fourth permission
 * (ruling D19 in `criteria/OPEN-QUESTIONS.md` of `@isdk/nobj-paper`; closes ISSUES I-42).
 *
 * Before D19 the same tier answered "is this line a field?" twice, differently:
 *   - the declared-key matcher folds separator runs (`labelPatternOf` joins tokens with
 *     `KEY_SEPARATOR_CLASS*`), so a Schema that declares `Official language` read `Official  language`;
 *   - the identity layer (`fieldLabelOfLine`, `classifyLine`, `getGenericKeyRegex`) demanded exactly
 *     one space, so the same bytes were `continuation` text whenever no Schema named them —
 *     swallowed into the value above, and invisible to `additionalProperties`.
 * D19 makes the identity grammar read the `separators` form, so one tier gives one answer.
 *
 * What the form does NOT buy, and what these tests hold shut:
 *   - a wider separator set: `KEY_SEPARATORS` stays closed (no NBSP, no ideographic space, no `.`);
 *   - a folded name: an UNdeclared key keeps the label as written, two written spellings stay two
 *     keys — folding maps a spelling onto a name the Schema declares, and there is no such name here.
 */
import { describe, expect, it } from 'vitest'
import { classifyLine } from '../src/line-kind'
import { fieldLabelOfLine, lineLooksLikeField, MAX_FIELD_LABEL_LENGTH } from '../src/field-label'
import { NObjParseNext } from '../src/nobj-parse'

/** Declares one key, and keeps undeclared ones (`additionalProperties` defaults to true, D5). */
const schema = { type: 'object', properties: { capital: { type: 'string' } } }
const CORE = { profile: 'core-0.1' as const }

const parse = (text: string, options = {}, s = schema) => NObjParseNext(text, s, options)

describe('a label boundary is a spelling of the name (D19)', () => {
  it('reads a doubled space as a field on `full`, and it ends the value above it (D17)', async () => {
    expect(await parse('capital: Berlin\nOfficial  language: Italian'))
      .toEqual({ capital: 'Berlin', 'Official  language': 'Italian' })
  })

  it('reads a tab and an en dash as the same kind of boundary', async () => {
    expect(await parse('capital: Berlin\nOfficial\tlanguage: Italian'))
      .toEqual({ capital: 'Berlin', 'Official\tlanguage': 'Italian' })
    expect(await parse('capital: Berlin\nOfficial–language: Italian'))
      .toEqual({ capital: 'Berlin', 'Official–language': 'Italian' })
  })

  it('binds the declared key when the Schema names it — the reading the declared channel already gave', async () => {
    const declared = {
      type: 'object',
      additionalProperties: false,
      properties: { capital: { type: 'string' }, 'Official language': { type: 'string' } },
    }
    expect(await parse('capital: Berlin\nOfficial  language: Italian', {}, declared))
      .toEqual({ capital: 'Berlin', 'Official language': 'Italian' })
  })

  it('is the `separators` form, not a tier: buy it on `core-0.1` and the line is a field there too', async () => {
    expect(await parse('capital: Berlin\nOfficial  language: Italian', { keyNames: ['separators'] }))
      .toEqual({ capital: 'Berlin', 'Official  language': 'Italian' })
  })

  it('keeps an undeclared label as written: two written boundaries are two keys, and nothing renames them', async () => {
    expect(await parse('capital: Berlin\nFlag colours  count: 6\nFlag colours count: 3'))
      .toEqual({ capital: 'Berlin', 'Flag colours  count': 6, 'Flag colours count': 3 })
  })
})

describe('`core-0.1` buys no boundary tolerance (the byte promise, D18)', () => {
  it('is not a field line: the line stays text and continues the value above it', async () => {
    expect(await parse('capital: Berlin\nOfficial  language: Italian', CORE))
      .toEqual({ capital: 'Berlin\nOfficial  language: Italian' })
  })

  it('standing alone, it binds nothing — the loss is pinned, not accidental (no diagnostic on core)', async () => {
    expect(await parse('Official  language: Italian', CORE)).toEqual({})
  })

  it('the tab and dash spellings are text here as well', async () => {
    expect(await parse('capital: Berlin\nOfficial\tlanguage: Italian', CORE))
      .toEqual({ capital: 'Berlin\nOfficial\tlanguage: Italian' })
  })
})

describe('the separator set stays closed (KEY_SEPARATORS is one list for both channels)', () => {
  it('a non-breaking space is not a boundary: it is inside the name, so the line is text', async () => {
    expect(await parse('capital: Berlin\nOfficial\u00a0language: Italian'))
      .toEqual({ capital: 'Berlin\nOfficial\u00a0language: Italian' })
  })

  it('an ideographic space is not a boundary either (measured: 0 occurrences in 155,403 model lines)', async () => {
    expect(await parse('capital: Berlin\n首都\u3000市: 柏林'))
      .toEqual({ capital: 'Berlin\n首都\u3000市: 柏林' })
  })

  it('D19 buys the boundary between words only: a run before the colon is still not a label', async () => {
    // The label must sit ON the colon (`fl-011`), so column-aligned text stays text on both tiers.
    // Measured 0 such lines in 155,403 model replies; widening it needs its own evidence and ruling.
    expect(await parse('capital: Berlin\nRegion  : Corsica')).toEqual({ capital: 'Berlin\nRegion  : Corsica' })
    expect(await parse('capital: Berlin\nRegion  : Corsica', CORE)).toEqual({ capital: 'Berlin\nRegion  : Corsica' })
  })
})

describe('the grammar helpers take the form, so no reader invents its own', () => {
  it('fieldLabelOfLine: one space by default, any run of separators with the form on', () => {
    expect(fieldLabelOfLine('Official  language: Italian')).toBeNull()
    expect(fieldLabelOfLine('Official  language: Italian', MAX_FIELD_LABEL_LENGTH, true)).toBe('Official  language')
    expect(fieldLabelOfLine('Official\tlanguage: Italian', MAX_FIELD_LABEL_LENGTH, true)).toBe('Official\tlanguage')
    expect(lineLooksLikeField('Official  language: Italian')).toBe(false)
    expect(lineLooksLikeField('Official  language: Italian', true)).toBe(true)
  })

  it('classifyLine is one answer per form set, and the tier is not part of it', () => {
    expect(classifyLine('Official  language: Italian', null)).toBe('continuation')
    expect(classifyLine('Official  language: Italian', null, true)).toBe('key')
  })

  it('the prose guards still hold with the form on: three words, no digits, no URL', () => {
    const wide = MAX_FIELD_LABEL_LENGTH
    expect(fieldLabelOfLine('this is a long prose: value', wide, true)).toBeNull()
    expect(fieldLabelOfLine('14:30', wide, true)).toBeNull()
    expect(fieldLabelOfLine('http://example.com: 5', wide, true)).toBeNull()
    expect(fieldLabelOfLine('The answer — the only one: yes', wide, true)).toBeNull()
  })
})
