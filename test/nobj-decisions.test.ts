// SPDX-License-Identifier: Apache-2.0
/**
 * Tests for the three adjudicated spec decisions (D1/D2/D3 in
 * criteria/OPEN-QUESTIONS.md in @isdk/nobj-paper) and the shared option / adjustment / writer API.
 */
import { describe, expect, it } from 'vitest'
import { PROFILE_CORE, PROFILE_FULL, adjustNObjValue, NObjParseNext, stringifyNObj } from '../src'

const str = { type: 'string' }

describe('D3 — an empty value yields an absent key', () => {
  it('drops the key entirely (no undefined-valued key)', async () => {
    const r: any = await NObjParseNext('A:', { type: 'object', properties: { A: str } })
    expect(r).toEqual({})
    expect(Object.keys(r)).toEqual([])
    expect('A' in r).toBe(false)
  })

  it('keeps explicit "" and null as written', async () => {
    expect(await NObjParseNext('A: ""', { type: 'object', properties: { A: str } })).toEqual({ A: '' })
    expect(await NObjParseNext('A: null', { type: 'object', properties: { A: { type: ['string', 'null'] } } })).toEqual({ A: null })
  })

  it('applies in nested objects too', async () => {
    const schema = { type: 'object', properties: { P: { type: 'object', properties: { A: str, B: str } } } }
    expect(await NObjParseNext('P:\n  A:\n  B: two', schema)).toEqual({ P: { B: 'two' } })
  })
})

describe('D2 — undeclared keys enter the result', () => {
  const schema = { type: 'object', properties: { A: str, B: str } }

  it('keeps an undeclared key that follows the declared ones (core and full)', async () => {
    expect(await NObjParseNext('A: one\nB: two\nZzz: noise', schema, { profile: PROFILE_CORE })).toEqual({ A: 'one', B: 'two', Zzz: 'noise' })
    expect(await NObjParseNext('A: one\nZzz: noise', schema)).toEqual({ A: 'one', Zzz: 'noise' })
  })

  it('D17: where the line sits is not a rule — before and between declared keys both become fields', async () => {
    expect(await NObjParseNext('Zzz: noise\nA: one', schema)).toEqual({ Zzz: 'noise', A: 'one' })
    expect(await NObjParseNext('A: one\nZzz: noise\nB: two', schema)).toEqual({ A: 'one', Zzz: 'noise', B: 'two' })
    // core-0.1 has one boundary rule and no switch; it is this one
    expect(await NObjParseNext('Zzz: noise\nA: one', schema, { profile: PROFILE_CORE })).toEqual({ Zzz: 'noise', A: 'one' })
  })

  it('boundaries: declared-only is the compatibility arm and brings the absorbed reading back', async () => {
    expect(await NObjParseNext('Zzz: noise\nA: one', schema, { boundaries: 'declared-only' })).toEqual({ A: 'one' })
    expect(await NObjParseNext('A: one\nZzz: noise\nB: two', schema, { boundaries: 'declared-only' })).toEqual({
      A: 'one\nZzz: noise',
      B: 'two',
    })
  })

  it('additionalProperties:false drops them and reports via onDiagnostic (full only)', async () => {
    const strict = { ...schema, additionalProperties: false }
    const seen: any[] = []
    const r = await NObjParseNext('A: one\nZzz: noise', strict, { onDiagnostic: d => seen.push(d) })
    expect(r).toEqual({ A: 'one' })
    expect(seen).toEqual([{ code: 'dropped_key', key: 'Zzz', line: 2 }])
  })

  it('the pseudo-JSON channel names a dropped undeclared key the same way, with its line', async () => {
    // one contract violation, one name: which channel read the bytes may not decide what a consumer
    // filtering on `dropped_key` can see
    const strict = { ...schema, additionalProperties: false }
    const seen: any[] = []
    const r = await NObjParseNext('{ "A": "one",\n  "Zzz": "noise" }', strict, { onDiagnostic: d => seen.push(d) })
    expect(r).toEqual({ A: 'one' })
    expect(seen).toEqual([{ code: 'dropped_key', key: 'Zzz', line: 2 }])
  })

  it('prose that ends in a colon is wrapper text, not a dropped key', async () => {
    const strict = { ...schema, additionalProperties: false }
    const seen: any[] = []
    const r = await NObjParseNext('sure:\n{ "A": "one", "Zzz": "noise" }\nthanks!', strict, {
      onDiagnostic: d => seen.push(d),
    })
    expect(r).toEqual({ A: 'one' })
    expect(seen.filter(d => d.code === 'dropped_key')).toEqual([{ code: 'dropped_key', key: 'Zzz', line: 2 }])
    expect(seen.map(d => d.text).filter(Boolean)).toEqual(['sure:', 'thanks!'])
  })

  it('wrapper text the locator gave up stays `json_text_dropped`', async () => {
    const strict = { ...schema, additionalProperties: false }
    const seen: any[] = []
    const r = await NObjParseNext('sure, here it is:\n{ "A": "one", "Zzz": "noise" }\nthanks!', strict, {
      onDiagnostic: d => seen.push(d),
    })
    expect(r).toEqual({ A: 'one' })
    const codes = seen.map(d => d.code)
    expect(codes).toContain('dropped_key')
    expect(codes).toContain('json_text_dropped')
    expect(seen.filter(d => d.code === 'dropped_key')).toEqual([{ code: 'dropped_key', key: 'Zzz', line: 2 }])
  })

  it('core profile never emits diagnostics', async () => {
    const seen: any[] = []
    const strict = { ...schema, additionalProperties: false }
    await NObjParseNext('A: one\nZzz: noise', strict, { profile: PROFILE_CORE, onDiagnostic: d => seen.push(d) })
    expect(seen).toEqual([])
  })
})

describe('D1 — inline commas are split on full only', () => {
  const schema = { type: 'object', properties: { Tags: { type: 'array', items: str } } }

  it('core: no split, the value stays a string', async () => {
    expect(await NObjParseNext('Tags: coding, typescript', schema, { profile: PROFILE_CORE })).toEqual({ Tags: 'coding, typescript' })
  })

  it('full: split (the default)', async () => {
    expect(await NObjParseNext('Tags: coding, typescript', schema)).toEqual({ Tags: ['coding', 'typescript'] })
    expect(await NObjParseNext('Tags: coding, typescript', schema, { profile: PROFILE_FULL })).toEqual({ Tags: ['coding', 'typescript'] })
  })
})

describe('adjustNObjValue — the shared low-level adjustment', () => {
  const value = { A: undefined, B: 'x', List: [undefined, 'y'], Nil: null }

  it('drop (default): removes empty keys and empty array elements', () => {
    expect(adjustNObjValue(value, { type: 'object', properties: { A: str, B: str, List: { type: 'array', items: str }, Nil: { type: ['string', 'null'] } } }))
      .toEqual({ B: 'x', List: ['y'], Nil: null })
  })

  it('null: writes null, and the declared type does not overrule the caller (ruling D26)', () => {
    // `C` is declared `string`, which forbids null. The reader used to drop the key instead, which
    // hid the fact that the caller's switch and the contract disagree — the Schema layer's report is
    // where that belongs (the same division ruling D13 draws).
    const schema = { type: 'object', properties: { A: { type: ['string', 'null'] }, C: str } }
    expect(adjustNObjValue({ A: undefined, C: undefined }, schema, { emptyValue: 'null' })).toEqual({ A: null, C: null })
  })

  it('raw: the source text as-is, never a fabricated container', () => {
    const schema = { type: 'object', properties: { A: str, L: { type: 'array', items: str }, O: { type: 'object' } } }
    expect(adjustNObjValue({ A: undefined, L: undefined, O: undefined }, schema, { emptyValue: 'raw' })).toEqual({ A: '' })
  })

  it('byType: empty per declared type, boolean/number fall back to drop', () => {
    const schema = {
      type: 'object',
      properties: {
        S: str,
        L: { type: 'array', items: str },
        O: { type: 'object', properties: { X: str } },
        Flag: { type: 'boolean' },
        N: { type: 'integer' },
      },
    }
    expect(adjustNObjValue({ S: undefined, L: undefined, O: undefined, Flag: undefined, N: undefined }, schema, { emptyValue: 'byType' }))
      .toEqual({ S: '', L: [], O: {} })
  })

  it('core profile ignores emptyValue', () => {
    const schema = { type: 'object', properties: { A: { type: ['string', 'null'] } } }
    expect(adjustNObjValue({ A: undefined }, schema, { profile: PROFILE_CORE, emptyValue: 'null' })).toEqual({})
  })

  it('removes contract-internal (skipDirectives) properties', () => {
    const schema = { type: 'object', properties: { A: str, internal: { $source: 'x' } } }
    expect(adjustNObjValue({ A: 'one', internal: 'secret' }, schema)).toEqual({ A: 'one' })
  })
})

describe('stringifyNObj — the writer', () => {
  const value = {
    Name: '张三',
    Age: 30,
    Active: true,
    Note: '第一行\n第二行',
    Addr: '五道口, 北京',
    Tags: ['a', 'b'],
    Empty: '',
    Nil: null,
    List: [{ K: 'v' }],
    Deep: { X: { Y: 1 } },
  }
  const schema: any = {
    type: 'object',
    properties: {
      Name: str,
      Age: { type: 'integer' },
      Active: { type: 'boolean' },
      Note: str,
      Addr: str,
      Tags: { type: 'array', items: str },
      Empty: str,
      Nil: { type: ['string', 'null'] },
      List: { type: 'array', items: { type: 'object', properties: { K: str } } },
      Deep: { type: 'object', properties: { X: { type: 'object', properties: { Y: { type: 'integer' } } } } },
    },
  }

  it('round-trips every field on the core profile', async () => {
    const text = stringifyNObj(value, schema, { profile: PROFILE_CORE })
    expect(await NObjParseNext(text, schema, { profile: PROFILE_CORE })).toEqual(value)
    // block form only: no flow containers, no YAML block scalars
    expect(text).not.toMatch(/\[[^\]]*[^\s]\]/)
    expect(text).not.toMatch(/[|>][-+]?\s*$/)
  })

  // NOTE: `drop` currently means "absent" (undefined), not "empty string / empty array".
  // Whether drop should also hide `""`, `[]`, `{}` (the bias argument) is an open question
  // — see the note in criteria/OPEN-QUESTIONS.md in @isdk/nobj-paper.
  it('honours emptyValue: written empties survive drop; null is only written when allowed', async () => {
    const dropped = stringifyNObj(value, schema)
    expect(dropped).toMatch(/^Empty: ""$/m)
    expect(await NObjParseNext(dropped, schema)).toEqual(value)

    const kept = stringifyNObj(value, schema, { emptyValue: 'byType' })
    expect(kept).toMatch(/^Empty: ""$/m)
    expect(await NObjParseNext(kept, schema)).toEqual(value)
  })

  it('writes schema display names, which the parser reads back', async () => {
    const named = { type: 'object', properties: { age: { name: '年龄', type: 'integer' } } }
    const text = stringifyNObj({ age: 30 }, named)
    expect(text.trim()).toBe('年龄: 30')
    expect(await NObjParseNext(text, named)).toEqual({ age: 30 })
  })

  it('style knobs are overridable, not hard-coded', () => {
    expect(stringifyNObj({ A: { B: 1 } }, undefined, { objectPrefix: '*', indent: 4 }).split('\n')[0]).toBe('* A:')
  })
})

describe('stringifyNObj — writer shapes the reader can read back', () => {
  it('writes nested arrays in the core `- - item` form', async () => {
    const schema = { type: 'object', properties: { Matrix: { type: 'array', items: { type: 'array', items: { type: 'string' } } } } }
    const text = stringifyNObj({ Matrix: [['a1', 'a2'], ['b1']] }, schema, { profile: PROFILE_CORE })
    expect(text).toBe('Matrix:\n  - - a1\n    - a2\n  - - b1')
    expect(await NObjParseNext(text, schema, { profile: PROFILE_CORE })).toEqual({ Matrix: [['a1', 'a2'], ['b1']] })
  })

  it('writes an x-sep array as one separator-separated line', async () => {
    const schema: any = { type: 'object', properties: { Tags: { type: 'array', 'x-sep': /,/, items: { type: 'string' } } } }
    const text = stringifyNObj({ Tags: ['a', 'b'] }, schema)
    expect(text).toBe('Tags: a,b')
    expect(await NObjParseNext(text, schema)).toEqual({ Tags: ['a', 'b'] })
  })

  it('escapes the separator inside values', async () => {
    const schema: any = { type: 'object', properties: { L: { type: 'array', 'x-sep': /;/, items: { type: 'string' } } } }
    const text = stringifyNObj({ L: ['a;b', 'c'] }, schema)
    expect(text).toBe('L: a\\;b;c')
    expect(await NObjParseNext(text, schema)).toEqual({ L: ['a;b', 'c'] })
  })

  it('does not fill an empty container with declared-but-absent keys', async () => {
    const schema = { type: 'object', properties: { O: { type: 'object', properties: { X: { type: 'string' } } } } }
    expect(stringifyNObj({ O: {} }, schema, { emptyValue: 'byType' })).toBe('O: {}')
  })
})
