// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest'
import { PROFILE_CORE, jsonRepairOptionsOf, resolveOptions } from '../src/options'
import { KEY_SEPARATORS, NObjParseNext } from '../src/nobj-parse'

/** The key-name contract as the repair library reads it: forms, separators, declared aliases. */
const spec = (forms: ('case' | 'separators')[], aliases: Record<string, readonly string[]> = {}) => ({
  forms,
  separators: KEY_SEPARATORS,
  aliases,
})

/** The behaviour the parser relies on from the repair library, stated in src/options.ts (I-40). */
const REPAIR_BASE = {
  literals: false, wrapArrays: true, dangling: true,
  escapes: 'json', unescapedQuotes: 'keep', comments: false,
  // written at the library's own value: not new behaviour, but no longer an unspoken inheritance
  coerceTypes: true, additionalProperties: true,
  onMultiple: 'best', onDiscard: 'report',
}
/** The library switches that carry an NObj switch of their own, so they are not constants. */
const MAPPED = ['keyMatching', 'stringCaptureStrategy', 'locate', 'emptyValue']

/**
 * Ruling D14: the pseudo-JSON path must not receive NObj's own option bag, whose names
 * `@isdk/json-repair` does not know - so it ran with all defaults and silently contradicted the
 * switches the line parser honours. These tests pin the translation and the behaviour it produces.
 */
describe('jsonRepairOptionsOf - NObj switches -> json-repair switches', () => {
  it('maps the production defaults (every key form, any-field-line boundaries, locating on)', () => {
    expect(jsonRepairOptionsOf(resolveOptions())).toEqual({
      keyMatching: spec(['case', 'separators']),
      stringCaptureStrategy: 'conservative',
      locate: true,
      emptyValue: 'drop',
      ...REPAIR_BASE,
    })
  })

  it('maps each empty-value mode onto the library\'s three (ruling D26)', () => {
    // The rung used to receive no word about empty members at all, so `V:` obeyed the switch while
    // `{ V: }` always answered "". `byType` is the mode the library cannot express: it settles every
    // empty member with one setting, so it gets the answer that loses nothing and the split stays in
    // the ledger (ISSUES I-48) rather than being hidden by a mapping that does not exist.
    expect(jsonRepairOptionsOf(resolveOptions({ emptyValue: 'drop' })).emptyValue).toBe('drop')
    expect(jsonRepairOptionsOf(resolveOptions({ emptyValue: 'null' })).emptyValue).toBe('null')
    expect(jsonRepairOptionsOf(resolveOptions({ emptyValue: 'raw' })).emptyValue).toBe('keep')
    expect(jsonRepairOptionsOf(resolveOptions({ emptyValue: 'byType' })).emptyValue).toBe('keep')
  })

  it('maps core defaults and the explicit switches', () => {
    // core-0.1 buys no folding: what it does buy is the Schema's display name, which travels as an
    // alias entry (ruling I-32), and aliases come from the Schema, not from the options.
    expect(jsonRepairOptionsOf(resolveOptions({ profile: 'core-0.1' }))).toEqual({
      keyMatching: spec([]),
      stringCaptureStrategy: 'conservative',
      locate: false,
      emptyValue: 'drop',
      ...REPAIR_BASE,
    })
    expect(jsonRepairOptionsOf(resolveOptions({ keyNames: false, boundaries: 'any-field-line' }))).toEqual({
      keyMatching: spec([]),
      stringCaptureStrategy: 'conservative',
      locate: true,
      emptyValue: 'drop',
      ...REPAIR_BASE,
    })
    expect(jsonRepairOptionsOf(resolveOptions({ locate: false }))).toEqual({
      keyMatching: spec(['case', 'separators']),
      stringCaptureStrategy: 'conservative',
      locate: false,
      emptyValue: 'drop',
      ...REPAIR_BASE,
    })
  })

  it('hands the repair NObj\'s own separator set and the Schema\'s display names', () => {
    expect(jsonRepairOptionsOf(resolveOptions(), { capital: ['Capital city'] }).keyMatching)
      .toEqual(spec(['case', 'separators'], { capital: ['Capital city'] }))
  })

  it('the pseudo-JSON path honours keyNames', async () => {
    const schema = { type: 'object', properties: { 'Official language': { type: 'string' } } }
    expect(await NObjParseNext('{ Official_language: Berlin }', schema, { profile: 'full' }))
      .toMatchObject({ 'Official language': 'Berlin' })
    expect(await NObjParseNext('{ Official_language: Berlin }', schema, { profile: 'full', keyNames: false }))
      .toMatchObject({ Official_language: 'Berlin' })
  })

  it('the pseudo-JSON path honours boundaries (any-field-line is the default)', async () => {
    const schema = { type: 'object', properties: { Capital: { type: 'string' } } }
    expect(await NObjParseNext('{ Capital: Berlin, Continent: Asia }', schema, { profile: 'full' }))
      .toEqual({ Capital: 'Berlin', Continent: 'Asia' })
    expect(await NObjParseNext('{ Capital: Berlin, Continent: Asia }', schema, { profile: 'full', boundaries: 'declared-only' }))
      .toEqual({ Capital: 'Berlin, Continent: Asia' })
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
  it('names a switch for every one the library owns — nothing is left unspoken', () => {
    // This is the *key-set* half of the account: the translation passes no key the account does not
    // name. The other half is compile-time — `LibrarySwitchesAllNamed` in src/options.ts fails the
    // build when the library owns a switch this interface does not mention (a rename or a new switch
    // is invisible to an intersection type, because every library option is optional).
    // `coerceTypes` and `additionalProperties` are stated at the library's own default: same behaviour,
    // but now a value a test can move and a reader can see.
    const declared = [...Object.keys(REPAIR_BASE), ...MAPPED].sort()
    expect(Object.keys(jsonRepairOptionsOf(resolveOptions())).sort()).toEqual(declared)
  })

  it('locating is a stated switch, not the library default: best fragment wins, ties go to the last', async () => {
    const schema = { type: 'object', properties: { Capital: { type: 'string' } } }
    // Two rival fragments. With `locate` on, `onMultiple: 'best'` ranks them, and an equal fit is
    // decided by position, last first - a model usually drafts before it answers. That is now
    // NObj's behaviour on `full`, stated rather than inherited, so a library upgrade cannot move it.
    const two = '{ Capital: Berlin } sure, and then: { Capital: Paris }'
    expect(await NObjParseNext(two, schema, { profile: 'full' })).toMatchObject({ Capital: 'Paris' })
    // `locate: false` is the 0.1.x reading: the whole text as one document, nothing scouted for.
    expect(await NObjParseNext(two, schema, { profile: 'full', locate: false })).toMatchObject({ Capital: 'Berlin' })
    // A fenced document still needs the `fences` rung: turning that switch off keeps the markers as
    // text, and locating must not undo it (ruling D13).
    const fenced = 'Sure!\n```json\n{ Capital: Berlin }\n```'
    expect(await NObjParseNext(fenced, schema, { profile: 'full' })).toMatchObject({ Capital: 'Berlin' })
    expect(await NObjParseNext(fenced, schema, { profile: 'full', fences: 'off' })).not.toMatchObject({ Capital: 'Berlin' })
  })

  it('a bare token stays the text the model wrote where the contract names no type', async () => {
    const schema = { type: 'object', properties: { Country: { type: 'string' }, Note: {} } }
    expect(await NObjParseNext('{ Country: France, Note: None }', schema, { profile: 'full' }))
      .toEqual({ Country: 'France', Note: 'None' })
    // Ruling D22 settled the pair this test used to pin as a defect: an undeclared property is text
    // unless its own bytes are JSON's `null` / `true` / `false` or a decimal number. Both channels now
    // read that one closed set, and `test/nobj-parse.untyped-base-types.test.ts` holds the set.
    expect(await NObjParseNext('Country: France\nNote: None', schema, { profile: 'full' }))
      .toEqual({ Country: 'France', Note: 'None' })
    // `core-0.1` infers nothing (D5), so the text is what both channels must give there too.
    expect(await NObjParseNext('Country: France\nNote: None', schema, { profile: PROFILE_CORE }))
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
