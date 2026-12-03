// SPDX-License-Identifier: Apache-2.0
/**
 * `locate` — letting the pseudo-JSON rung find the document inside the text.
 *
 * `@isdk/json-repair@0.2.0` added it, NObj had it pinned off (ruling D14 / ISSUES I-40 said the
 * repair rung must not scout for JSON). This is the counter-ruling, measured: on exactly the shapes
 * ISSUES I-8 is about, the line channel answers `{}` while locating answers the object and reports
 * the wrapper it threw away. So the capability is ON by default on `full`, switchable, and off on
 * `core-0.1` (ruling D13: model-output tolerance is not a core behaviour).
 */
import { describe, expect, it } from 'vitest'
import { PROFILE_CORE, jsonRepairOptionsOf, resolveOptions } from '../src/options'
import { NObjParseNext } from '../src/nobj-parse'

const RECORD = {
  type: 'object',
  properties: { capital: { type: 'string' }, population: { type: 'integer' } },
}

describe('locate — the switch', () => {
  it('defaults on for full and off for core-0.1', () => {
    expect(resolveOptions().locate).toBe(true)
    expect(resolveOptions({ profile: PROFILE_CORE }).locate).toBe(false)
    expect(resolveOptions({ locate: false }).locate).toBe(false)
  })

  it('is mapped to the library switch, and stated rather than inherited (D14)', () => {
    expect(jsonRepairOptionsOf(resolveOptions()).locate).toBe(true)
    expect(jsonRepairOptionsOf(resolveOptions({ profile: PROFILE_CORE })).locate).toBe(false)
    expect(jsonRepairOptionsOf(resolveOptions({ locate: false })).locate).toBe(false)
    // what locating makes observable must also be named, not inherited from the library
    const opts = jsonRepairOptionsOf(resolveOptions())
    expect(opts.onMultiple).toBe('best')
    expect(opts.onDiscard).toBe('report')
  })
})

describe('locate — what it buys (ISSUES I-8 shapes)', () => {
  it('reads a JSON document behind a `---` and after a `...`', async () => {
    expect(await NObjParseNext('---\n{capital: Berlin}\n...', RECORD))
      .toEqual({ capital: 'Berlin' })
  })

  it('reads a JSON document before the closing sentence', async () => {
    expect(await NObjParseNext('{"capital":"Berlin"}\nHope this helps', RECORD))
      .toEqual({ capital: 'Berlin' })
  })

  it('reads a JSON document behind a prose lead-in', async () => {
    expect(await NObjParseNext('Sure:\n{"capital":"Berlin","population":3600000}', RECORD))
      .toEqual({ capital: 'Berlin', population: 3600000 })
  })

  it('the switch off puts the line channel back, wrapper and all', async () => {
    // `locate: false` is the 0.1.x gate: the text itself must already be bracket-delimited.
    expect(await NObjParseNext('---\n{capital: Berlin}\n...', RECORD, { locate: false }))
      .not.toEqual({ capital: 'Berlin' })
  })

  it('core-0.1 does not locate', async () => {
    expect(await NObjParseNext('---\n{capital: Berlin}\n...', RECORD, { profile: PROFILE_CORE }))
      .not.toEqual({ capital: 'Berlin' })
  })

  it('reporting the wrapper: locating is visible through onDiagnostic', async () => {
    const seen: any[] = []
    await NObjParseNext('---\n{capital: Berlin}\n...', RECORD, { onDiagnostic: d => seen.push(d) })
    expect(seen).toEqual([
      { code: 'json_text_dropped', text: '---' },
      { code: 'json_text_dropped', text: '...' },
    ])
  })
})

describe('locate — what it must not touch', () => {
  it('a line-channel text with no brackets never enters the repair rung', async () => {
    // locating this in the library keeps the `---` inside the value; the line channel is right here.
    expect(await NObjParseNext('capital: Berlin\n---\npopulation: 3600000', RECORD))
      .toEqual({ capital: 'Berlin', population: 3600000 })
  })

  it('brackets inside a value do not open the gate', async () => {
    const schema = { type: 'object', properties: { note: { type: 'string' }, capital: { type: 'string' } } }
    expect(await NObjParseNext('note: see {foo} here\ncapital: Berlin', schema))
      .toEqual({ note: 'see {foo} here', capital: 'Berlin' })
  })

  it('`fences: off` keeps fence markers as text, so a fenced document is not located either (D13)', async () => {
    const open = { type: 'object', additionalProperties: true }
    expect(await NObjParseNext('```json\n{"capital": "Berlin"}\n```', open)).toEqual({ capital: 'Berlin' })
    expect(await NObjParseNext('```json\n{"capital": "Berlin"}\n```', open, { fences: 'off' })).toEqual({})
  })
})
