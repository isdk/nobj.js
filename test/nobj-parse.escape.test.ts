// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest'
import { NObjParseNext } from '../src/nobj-parse'

/**
 * ISSUES I-41: one backslash rule, stated once, honoured by every channel.
 *
 * The rule: a backslash is content, except (a) inside a quoted value, where the escapes strict
 * JSON defines decode, and (b) in front of a separator the writer protected during an `x-sep` or
 * implicit split, where the backslash was syntax for the split and is gone once the split is done.
 *
 * What it replaces is `parsePrimitive`'s last step `text.replace(/\\(.)/g, '$1')`, which fired on
 * every string value whatever its shape: it deleted a byte from `note: C:\Users` (→ `C:Users`),
 * and it decoded nothing, so `note: line1\nline2` lost its backslash without gaining a newline.
 * The core-0.1 reference implementation (criteria/py/nobj_core.py in @isdk/nobj-paper) keeps those bytes; the
 * TypeScript reader did not, which breaks the claim that a minimal reader can reproduce core from
 * the profile text (ruling D13), and repeats for escapes what ruling D14 measures for types: which
 * channel read the value decides what the value is. The one rule that replaced it is D15.
 */
const note = { type: 'object', properties: { note: { type: 'string' } } }

/** One field line, read by the line channel in each profile. */
async function readLine(text: string, profile: 'core-0.1' | 'full') {
  return (await NObjParseNext(text, note, { profile }))?.note
}

describe('a backslash in a captured (unquoted) value is content', () => {
  const cases: [string, string][] = [
    ['note: line1\\nline2', 'line1\\nline2'],
    ['note: C:\\Users', 'C:\\Users'],
    ['note: \\d+\\.\\w*', '\\d+\\.\\w*'],
    ['note: \\$10', '\\$10'],
    ['note: Sundays\\Copy', 'Sundays\\Copy'],
  ]
  for (const profile of ['core-0.1', 'full'] as const) {
    for (const [text, want] of cases) {
      it(`${profile}: ${JSON.stringify(text)} keeps every backslash`, async () => {
        expect(await readLine(text, profile)).toBe(want)
      })
    }
  }
})

describe('a quoted value decodes the escapes strict JSON defines', () => {
  const cases: [string, string][] = [
    ['note: "line1\\nline2"', 'line1\nline2'],
    ['note: "tab\\there"', 'tab\there'],
    ['note: "say \\"hi\\""', 'say "hi"'],
    ['note: "back\\\\slash"', 'back\\slash'],
    ['note: "caf\\u00e9"', 'café'],
  ]
  for (const profile of ['core-0.1', 'full'] as const) {
    for (const [text, want] of cases) {
      it(`${profile}: ${JSON.stringify(text)} decodes`, async () => {
        expect(await readLine(text, profile)).toBe(want)
      })
    }
  }
})

describe('an escape strict JSON does not define keeps its backslash everywhere', () => {
  const cases: [string, string][] = [
    // The same content in both channels: the repair channel reads these bytes as pseudo-JSON.
    ['note: "a\\qb"', 'a\\qb'],
    ['note: "C:\\Users"', 'C:\\Users'],
    ['note: "\\$10"', '\\$10'],
    ['note: "\\x41"', '\\x41'],
  ]
  for (const profile of ['core-0.1', 'full'] as const) {
    for (const [text, want] of cases) {
      it(`${profile}: ${JSON.stringify(text)}`, async () => {
        expect(await readLine(text, profile)).toBe(want)
      })
    }
  }
})

describe('the backslash that protected a split separator is gone once the split is done', () => {
  it('unescapes an escaped x-sep separator', async () => {
    const schema = { type: 'object', properties: { L: { type: 'array', 'x-sep': /;/, items: { type: 'string' } } } }
    expect(await NObjParseNext('L: a\\;b;c', schema)).toEqual({ L: ['a;b', 'c'] })
  })

  it('unescapes it inside a quoted item too, and leaves other backslashes alone', async () => {
    const schema = { type: 'object', properties: { L: { type: 'array', 'x-sep': /;/, items: { type: 'string' } } } }
    expect(await NObjParseNext('L: "a\\;b";c\\d', schema)).toEqual({ L: ['a;b', 'c\\d'] })
  })

  it('unescapes the implicit comma split (full only)', async () => {
    const schema = { type: 'object', properties: { Tags: { type: 'array', items: { type: 'string' } } } }
    expect(await NObjParseNext('Tags: a\\,b, c', schema, { profile: 'full' })).toEqual({ Tags: ['a,b', 'c'] })
  })
})
