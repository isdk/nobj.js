// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest'
import { jsonRepairOptionsOf, resolveOptions } from '../src/options'
import { NObjParseNext } from '../src/nobj-parse'

/** The behaviour the parser relies on from the repair library, stated in src/options.ts (I-40). */
const REPAIR_BASE = {
  locate: false, literals: false, wrapArrays: true, dangling: true,
  escapes: 'json', unescapedQuotes: 'keep', comments: false,
}

/**
 * ISSUES I-24: the pseudo-JSON path used to receive NObj's own option bag, whose names
 * `@isdk/json-repair` does not know - so it ran with all defaults and silently contradicted the
 * switches the line parser honours. These tests pin the translation and the behaviour it produces.
 */
describe('jsonRepairOptionsOf - NObj switches -> json-repair switches', () => {
  it('maps the production defaults (normalized keys, declared-only boundaries)', () => {
    expect(jsonRepairOptionsOf(resolveOptions())).toEqual({
      keyMatching: true,
      stringCaptureStrategy: 'aggressive',
      ...REPAIR_BASE,
    })
  })

  it('maps core defaults and the explicit switches', () => {
    expect(jsonRepairOptionsOf(resolveOptions({ profile: 'core-0.1' }))).toEqual({
      keyMatching: false,
      stringCaptureStrategy: 'aggressive',
      ...REPAIR_BASE,
    })
    expect(jsonRepairOptionsOf(resolveOptions({ keyNames: 'literal', boundaries: 'any-field-line' }))).toEqual({
      keyMatching: false,
      stringCaptureStrategy: 'conservative',
      ...REPAIR_BASE,
    })
  })

  it('the pseudo-JSON path honours keyNames', async () => {
    const schema = { type: 'object', properties: { 'Official language': { type: 'string' } } }
    expect(await NObjParseNext('{ Official_language: Berlin }', schema, { profile: 'full' }))
      .toMatchObject({ 'Official language': 'Berlin' })
    expect(await NObjParseNext('{ Official_language: Berlin }', schema, { profile: 'full', keyNames: 'literal' }))
      .toMatchObject({ Official_language: 'Berlin' })
  })

  it('the pseudo-JSON path honours boundaries', async () => {
    const schema = { type: 'object', properties: { Capital: { type: 'string' } } }
    expect(await NObjParseNext('{ Capital: Berlin, Continent: Asia }', schema, { profile: 'full' }))
      .toEqual({ Capital: 'Berlin, Continent: Asia' })
    expect(await NObjParseNext('{ Capital: Berlin, Continent: Asia }', schema, { profile: 'full', boundaries: 'any-field-line' }))
      .toEqual({ Capital: 'Berlin', Continent: 'Asia' })
  })
})

/**
 * ISSUES I-40: `@isdk/json-repair@0.2.0` turned several repairs on by default (locating JSON in
 * prose, wrapping a record into a declared list, reading another language's bare literals,
 * decoding escapes). A dependency's defaults are not NObj's contract: whichever behaviour the
 * parse relies on has to be named here, or a rung changes meaning when the library is upgraded
 * and the ladder reports a tolerance nobody asked for.
 */
describe('jsonRepairOptionsOf - the repair behaviour NObj relies on is stated, not inherited', () => {
  it('names every dependency switch the parse depends on, and inherits none', () => {
    const declared = [...Object.keys(REPAIR_BASE), 'keyMatching', 'stringCaptureStrategy'].sort()
    expect(Object.keys(jsonRepairOptionsOf(resolveOptions())).sort()).toEqual(declared)
  })

  it('finding JSON inside prose stays the `fences` rung; the repair rung must not scout for it', async () => {
    const schema = { type: 'object', properties: { Capital: { type: 'string' } } }
    // A document the repair layer is asked to read, with a rival fragment behind it. With the
    // 0.2.0 default (`locate: true`) the library ranks fragments and answers from the last one;
    // NObj reads what the contract was handed, and fence wrapping is the `fences` rung's job.
    const two = '{ Capital: Berlin } sure, and then: { Capital: Paris }'
    expect(await NObjParseNext(two, schema, { profile: 'full' })).toMatchObject({ Capital: 'Berlin' })
    // and a fenced document still needs the rung, not the library
    const fenced = 'Sure!\n```json\n{ Capital: Berlin }\n```'
    expect(await NObjParseNext(fenced, schema, { profile: 'full' })).toMatchObject({ Capital: 'Berlin' })
    expect(await NObjParseNext(fenced, schema, { profile: 'full', fences: 'off' })).not.toMatchObject({ Capital: 'Berlin' })
  })

  it('a bare token stays the text the model wrote where the contract names no type', async () => {
    const schema = { type: 'object', properties: { Country: { type: 'string' }, Note: {} } }
    expect(await NObjParseNext('{ Country: France, Note: None }', schema, { profile: 'full' }))
      .toEqual({ Country: 'France', Note: 'None' })
  })

  it('a record where the contract declares a list becomes one item', async () => {
    const schema = { type: 'array', items: { type: 'object', properties: { Country: { type: 'string' } } } }
    expect(await NObjParseNext('{ Country: France }', schema, { profile: 'full' }))
      .toEqual([{ Country: 'France' }])
  })

  it('JSON escapes decode; an escape JSON does not define stays as written (I-41)', async () => {
    const schema = { type: 'object', properties: { a: { type: 'string' }, b: { type: 'string' }, c: { type: 'string' } } }
    expect(await NObjParseNext('{ a: "x\\ny", b: "a\\qb" }', schema, { profile: 'full' }))
      .toEqual({ a: 'x\ny', b: 'a\\qb' })
    // What the switch buys: a Windows path, a regular expression and an over-escaped `$` keep the
    // backslash that is their content. `escapes: 'json5'` deleted it (`C:\\Users` -> `C:Users`).
    expect(await NObjParseNext('{ a: "C:\\Users", b: "\\d+\\\\w*", c: "\\$10" }', schema, { profile: 'full' }))
      .toEqual({ a: 'C:\\Users', b: '\\d+\\w*', c: '\\$10' })
  })
})
