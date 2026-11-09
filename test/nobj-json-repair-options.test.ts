// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest'
import { jsonRepairOptionsOf, resolveOptions } from '../src/options'
import { NObjParseNext } from '../src/nobj-parse'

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
    })
  })

  it('maps core defaults and the explicit switches', () => {
    expect(jsonRepairOptionsOf(resolveOptions({ profile: 'core-0.1' }))).toEqual({
      keyMatching: false,
      stringCaptureStrategy: 'aggressive',
    })
    expect(jsonRepairOptionsOf(resolveOptions({ keyNames: 'literal', boundaries: 'any-field-line' }))).toEqual({
      keyMatching: false,
      stringCaptureStrategy: 'conservative',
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
