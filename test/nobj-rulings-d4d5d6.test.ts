// SPDX-License-Identifier: Apache-2.0
/**
 * Profile-gated rulings, pinned at the unit level as well as in the conformance corpus.
 *
 * - D4  boolean words: `core-0.1` knows only `true` / `false`; `full` adds the English
 *       natural-language spellings and the CJK ones.
 * - D5  unconstrained schemas: an absent schema is `{}`; inference is `full`-only,
 *       all-or-nothing, and ordered object → array → string.
 * - D6  reader totality: a coercion miss yields the source text and never throws.
 */
import { describe, expect, it } from 'vitest'
import {
  CORE_FALSE_WORDS, CORE_TRUE_WORDS, FULL_EXTRA_FALSE_WORDS, FULL_EXTRA_TRUE_WORDS,
  NObjParseNext, PROFILE_CORE, PROFILE_FULL, stringifyNObj,
} from '../src'

const obj = (props: any) => ({ type: 'object', properties: props })
const BOOL = { type: 'boolean' }
const STR = { type: 'string' }
const INT = { type: 'integer' }

describe('D4: boolean word lists are profile-gated', () => {
  it('core accepts only true/false, case-insensitively', async () => {
    expect(await NObjParseNext('Flag: true', obj({ Flag: BOOL }), { profile: PROFILE_CORE })).toEqual({ Flag: true })
    expect(await NObjParseNext('Flag: FALSE', obj({ Flag: BOOL }), { profile: PROFILE_CORE })).toEqual({ Flag: false })
    for (const word of ['yes', 'no', 'y', 'n', 'on', 'off', 'ok', '是', '否', '有', '无', '启用']) {
      expect(await NObjParseNext(`Flag: ${word}`, obj({ Flag: BOOL }), { profile: PROFILE_CORE }),
        `core must not guess ${word}`).toEqual({ Flag: word })
    }
  })

  it('full adds the English and CJK spellings an LLM actually emits', async () => {
    for (const word of ['yes', 'on', 'ok', '是', '对', '有', '真', '开', '开启', '启用']) {
      expect(await NObjParseNext(`Flag: ${word}`, obj({ Flag: BOOL }), { profile: PROFILE_FULL }),
        `full should accept ${word}`).toEqual({ Flag: true })
    }
    for (const word of ['no', 'off', '否', '不', '错', '无', '假', '关', '关闭', '禁用']) {
      expect(await NObjParseNext(`Flag: ${word}`, obj({ Flag: BOOL }), { profile: PROFILE_FULL }),
        `full should accept ${word}`).toEqual({ Flag: false })
    }
  })

  it('the tables are declared in one place and never overlap', () => {
    expect(CORE_TRUE_WORDS).toEqual(['true'])
    expect(CORE_FALSE_WORDS).toEqual(['false'])
    const all = [...CORE_TRUE_WORDS, ...FULL_EXTRA_TRUE_WORDS, ...CORE_FALSE_WORDS, ...FULL_EXTRA_FALSE_WORDS]
    expect(new Set(all).size).toBe(all.length)
  })
})

describe('D5: unconstrained schemas', () => {
  it('an absent schema behaves exactly like {} (full)', async () => {
    for (const schema of [undefined, {}]) {
      expect(await NObjParseNext('A: 1\nB: 2', schema as any, { profile: PROFILE_FULL })).toEqual({ A: 1, B: 2 })
      expect(await NObjParseNext('- a\n- b', schema as any, { profile: PROFILE_FULL })).toEqual(['a', 'b'])
      expect(await NObjParseNext('- - a\n- - b', schema as any, { profile: PROFILE_FULL })).toEqual([['a'], ['b']])
      expect(await NObjParseNext('A: 1\nnot a key\nB: 2', schema as any, { profile: PROFILE_FULL }))
        .toBe('A: 1\nnot a key\nB: 2')
    }
  })

  it('core infers nothing: not an object, not an array, not a number', async () => {
    expect(await NObjParseNext('A: 1\nB: 2', {}, { profile: PROFILE_CORE })).toBe('A: 1\nB: 2')
    expect(await NObjParseNext('A: 1\nB: 2', undefined as any, { profile: PROFILE_CORE })).toBe('A: 1\nB: 2')
    expect(await NObjParseNext('N: 0644', obj({ N: {} }), { profile: PROFILE_CORE })).toEqual({ N: '0644' })
  })

  it('loose mode has a round-trip fixed point', async () => {
    for (const text of ['A: 1\nB: 2', '- a\n- b', '{ "Name": "Alice" }']) {
      const once = await NObjParseNext(text, {} as any, { profile: PROFILE_FULL })
      const twice = await NObjParseNext(stringifyNObj(once, {} as any, { profile: PROFILE_FULL }), {} as any, { profile: PROFILE_FULL })
      expect(twice, `parse(stringify(parse(${JSON.stringify(text)})))`).toEqual(once)
    }
  })
})

describe('D6: the reader is total', () => {
  it('a coercion miss yields the source text instead of throwing', async () => {
    expect(await NObjParseNext('N: 三点', obj({ N: INT }), { profile: PROFILE_CORE })).toEqual({ N: '三点' })
    expect(await NObjParseNext('N: abc', obj({ N: { type: 'number' } }), { profile: PROFILE_CORE })).toEqual({ N: 'abc' })
    expect(await NObjParseNext('Flag: 是否', obj({ Flag: BOOL }), { profile: PROFILE_FULL })).toEqual({ Flag: '是否' })
  })

  it('a declared string never gets coerced, whatever the text looks like', async () => {
    expect(await NObjParseNext('S: null', obj({ S: STR }), { profile: PROFILE_FULL })).toEqual({ S: 'null' })
    expect(await NObjParseNext('S: 119', obj({ S: STR }), { profile: PROFILE_FULL })).toEqual({ S: '119' })
    expect(await NObjParseNext('N: 0644', obj({ N: INT }), { profile: PROFILE_CORE })).toEqual({ N: 644 })
  })
})
