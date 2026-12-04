// SPDX-License-Identifier: Apache-2.0
/**
 * `keyNames` is a SET of spelling forms, not a two-valued mode (closes the case-folding open
 * question, I-32 in the issue ledger).
 *
 * Three forms, each purchasable on its own:
 *   - `case`        - `COUNTRY` is `Country`
 *   - `separators`  - `Official-Language` is `Official language` (word boundary, incl. camelCase)
 *   - `displayName` - the Schema's declared `name` is a spelling of the field, in BOTH directions
 *
 * The tiers are defaults over these forms, nothing else:
 *   - `core-0.1` -> `['displayName']`: the name in the text is the name the Schema prints, byte for
 *     byte. Case and separators are strict, so a minimal implementation stays byte-predictable.
 *   - `full`     -> all three.
 */
import { describe, expect, it } from 'vitest'
import { KEY_SEPARATORS, NObjParseNext } from '../src/nobj-parse'
import { stringifyNObj } from '../src/nobj-stringify'
import { jsonRepairOptionsOf, resolveOptions } from '../src/options'

const NAME_SCHEMA: any = {
  type: 'object',
  properties: {
    Country: { type: 'string' },
    'Official language': { type: 'string' },
  },
}
const ALIAS_SCHEMA: any = {
  type: 'object',
  properties: { capital: { type: 'string', name: 'Capital city' } },
}

const read = (text: string, schema: any, options: any) => NObjParseNext(text, schema, options)

describe('the tier defaults are statements about the forms', () => {
  it('core-0.1 = displayName only: case and separators are byte-strict', async () => {
    expect(await read('country: France', NAME_SCHEMA, { profile: 'core-0.1' }))
      .toEqual({ country: 'France' }) // no `case` form: not the declared key, kept as its own
    expect(await read('official_language: Italian', NAME_SCHEMA, { profile: 'core-0.1' }))
      .toEqual({ official_language: 'Italian' })
    expect(await read('Country: France', NAME_SCHEMA, { profile: 'core-0.1' }))
      .toEqual({ Country: 'France' })
  })

  it('core-0.1 still binds the display name the Schema prints', async () => {
    expect(await read('Capital city: Berlin', ALIAS_SCHEMA, { profile: 'core-0.1' }))
      .toEqual({ capital: 'Berlin' })
    // canonical is always a legal spelling - turning the alias on does not turn it off
    expect(await read('capital: Berlin', ALIAS_SCHEMA, { profile: 'core-0.1' }))
      .toEqual({ capital: 'Berlin' })
  })

  it('full = every form', async () => {
    for (const spelling of ['country', 'COUNTRY', 'official_language', 'OFFICIAL-LANGUAGE', 'officialLanguage'])
      expect(await read(`${spelling}: x`, NAME_SCHEMA, { profile: 'full' }), spelling).toBeTruthy()
    const out: any = await read('COUNTRY: France\nOFFICIAL LANGUAGE: Italian', NAME_SCHEMA, { profile: 'full' })
    expect(out).toEqual({ Country: 'France', 'Official language': 'Italian' })
  })
})

describe('each form is purchasable on its own', () => {
  it('case alone binds case variants and nothing else', async () => {
    const options = { profile: 'core-0.1', keyNames: ['case'] }
    expect(await read('COUNTRY: France', NAME_SCHEMA, options)).toEqual({ Country: 'France' })
    expect(await read('Official-Language: Italian', NAME_SCHEMA, options))
      .toEqual({ 'Official-Language': 'Italian' })
  })

  it('separators alone folds a boundary whose case stays put', async () => {
    const snake: any = { type: 'object', properties: { official_language: { type: 'string' } } }
    const options = { profile: 'core-0.1', keyNames: ['separators'] }
    // `_`, `-`, a space or nothing: one boundary, as long as the letters around it keep their case.
    for (const spelling of ['official-language', 'official language', 'official\tlanguage', 'officiallanguage'])
      expect(await read(`${spelling}: Italian`, snake, options), spelling)
        .toEqual({ official_language: 'Italian' })
    // A boundary that also changes a letter is a case question, not a separator question:
    // `Official language` (the other schema) needs `case` as well.
    expect(await read('Official-Language: Italian', NAME_SCHEMA, options))
      .toEqual({ 'Official-Language': 'Italian' })
    expect(await read('Official-Language: Italian', NAME_SCHEMA, { profile: 'core-0.1', keyNames: ['case', 'separators'] }))
      .toEqual({ 'Official language': 'Italian' })
  })

  it('displayName alone binds the printed name byte-strictly', async () => {
    const options = { profile: 'core-0.1', keyNames: ['displayName'] }
    expect(await read('Capital city: Berlin', ALIAS_SCHEMA, options)).toEqual({ capital: 'Berlin' })
    expect(await read('capital city: Berlin', ALIAS_SCHEMA, options))
      .toEqual({ 'capital city': 'Berlin' })
  })

  it('`false` is no form at all: only the canonical key, byte for byte', async () => {
    const options = { profile: 'full', keyNames: false }
    expect(await read('COUNTRY: France', NAME_SCHEMA, options)).toEqual({ COUNTRY: 'France' })
    expect(await read('Capital city: Berlin', ALIAS_SCHEMA, options)).toEqual({ 'Capital city': 'Berlin' })
  })

  it('`true` is every form, and a bare member is a one-element set', async () => {
    expect(await read('country: France', NAME_SCHEMA, { profile: 'core-0.1', keyNames: true }))
      .toEqual({ Country: 'France' })
    expect(await read('COUNTRY: France', NAME_SCHEMA, { profile: 'core-0.1', keyNames: 'case' }))
      .toEqual({ Country: 'France' })
  })
})

describe('the separator set is a declared constant, not two regexes that drifted', () => {
  it('names the characters that count as a word separator', () => {
    expect(KEY_SEPARATORS).toEqual([' ', '\t', '_', '-', '–', '—'])
  })

  it('reads en dash, em dash and tab as separators, and `.` as content', async () => {
    const options = { profile: 'core-0.1', keyNames: ['case', 'separators'] }
    for (const spelling of ['Official-Language', 'Official–Language', 'Official—Language', 'Official\tLanguage'])
      expect(await read(`${spelling}: Italian`, NAME_SCHEMA, options), spelling)
        .toEqual({ 'Official language': 'Italian' })
    // `.` is content: a declared `a.b` is reached byte for byte, and never by a spaced spelling.
    const dotted: any = { type: 'object', properties: { 'a.b': { type: 'string' } } }
    expect(await read('a.b: x', dotted, options)).toEqual({ 'a.b': 'x' })
    expect(await read('a b: x', dotted, options)).not.toEqual({ 'a.b': 'x' })
  })
})

describe('a strict core keeps two keys that differ only in case', () => {
  const TWIN: any = { type: 'object', properties: { Country: { type: 'string' }, country: { type: 'string' } } }

  it('byte-strict core reads both', async () => {
    expect(await read('Country: A\ncountry: B', TWIN, { profile: 'core-0.1' }))
      .toEqual({ Country: 'A', country: 'B' })
  })

  it('with the `case` form the pair collapses, and that is the form being bought', async () => {
    const out = await read('Country: A\ncountry: B', TWIN, { profile: 'core-0.1', keyNames: ['case'] })
    expect(Object.keys(out)).toEqual(['Country'])
  })
})

describe('the writer emits exactly what the reader of the same options accepts', () => {
  const VALUE = { capital: 'Berlin' }

  it('displayName on writes the printed name; the same options read it back', async () => {
    for (const options of [{ profile: 'full' }, { profile: 'core-0.1', keyNames: ['displayName'] }]) {
      const text = stringifyNObj(VALUE as any, ALIAS_SCHEMA, options as any)
      expect(text).toBe('Capital city: Berlin')
      expect(await read(text, ALIAS_SCHEMA, options)).toEqual(VALUE)
    }
  })

  it('displayName off writes the canonical key; the same options read it back', async () => {
    for (const options of [{ profile: 'core-0.1' , keyNames: false }, { profile: 'core-0.1', keyNames: ['case'] }]) {
      const text = stringifyNObj(VALUE as any, ALIAS_SCHEMA, options as any)
      expect(text).toBe('capital: Berlin')
      expect(await read(text, ALIAS_SCHEMA, options)).toEqual(VALUE)
    }
  })
})

describe('the pseudo-JSON channel honours the same forms (ruling D14)', () => {
  it('resolves the same spellings as the line channel', async () => {
    const cases: Array<[string, any, any]> = [
      ['{ COUNTRY: France }', NAME_SCHEMA, { Country: 'France' }],
      ['{ Official-Language: Italian }', NAME_SCHEMA, { 'Official language': 'Italian' }],
      ['{ Capital city: Berlin }', ALIAS_SCHEMA, { capital: 'Berlin' }],
    ]
    for (const [text, schema, want] of cases)
      expect(await read(text, schema, { profile: 'full' }), text).toEqual(want)
  })

  it('strict forms are strict there too', async () => {
    expect(await read('{ COUNTRY: France }', NAME_SCHEMA, { profile: 'full', keyNames: false }))
      .toEqual({ COUNTRY: 'France' })
    expect(await read('{ Capital city: Berlin }', ALIAS_SCHEMA, { profile: 'full', keyNames: ['case'] }))
      .not.toEqual({ capital: 'Berlin' })
  })

  it('the projection names every form and the alias set - nothing is inherited', () => {
    expect(jsonRepairOptionsOf(resolveOptions({ profile: 'full' })).keyMatching)
      .toEqual({ forms: ['case', 'separators'], separators: KEY_SEPARATORS, aliases: {} })
    expect(jsonRepairOptionsOf(resolveOptions({ profile: 'core-0.1' })).keyMatching)
      .toEqual({ forms: [], separators: KEY_SEPARATORS, aliases: {} })
  })
})

describe('a form name is checked, not ignored', () => {
  it('a typo is an error, not a silently empty set', () => {
    expect(() => resolveOptions({ keyNames: ['cases'] } as any))
      .toThrow(/unknown form "cases"/)
  })
})
