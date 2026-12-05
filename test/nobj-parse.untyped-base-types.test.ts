/**
 * D22 — a declared key with no declared type is text, and a type comes only from one closed set
 * that both channels read: JSON's own `null` / `true` / `false` spellings, and a decimal number.
 *
 * Before this ruling the line channel reached further than the pseudo-JSON channel: it consulted
 * the truth-word table (`yes`, `是`), another language's null words (`None`, `nil`) and
 * JavaScript's `Number()` (`0x10` → 16, `Infinity`), so the same schema gave `null` for
 * `V: None` and `"None"` for `{ "V": None }`. These tests pin the closed set and the agreement.
 */
import { describe, expect, it } from 'vitest'
import { NObjParseNext } from '../src/nobj-parse'

const untyped = { type: 'object', properties: { V: {} } } as const

/** Every token read on the line channel and on the pseudo-JSON channel of the same schema. */
async function bothWays(token: string, options?: Parameters<typeof NObjParseNext>[2]) {
  return {
    line: await NObjParseNext(`V: ${token}`, untyped, options),
    json: await NObjParseNext(`{ "V": ${token} }`, untyped, options),
  }
}

describe('D22: the closed set an undeclared property may take (full)', () => {
  it('keeps a null word from another language as text', async () => {
    for (const token of ['None', 'nil', 'undefined'])
      expect(await NObjParseNext(`V: ${token}`, untyped), `${token} is the model's bytes`).toEqual({
        V: token,
      })
  })

  it('keeps dictionary truth words as text, on both channels', async () => {
    for (const token of ['yes', 'on', '是', '对']) {
      const { line, json } = await bothWays(token)
      expect(line, `line: V: ${token}`).toEqual({ V: token })
      expect(json, `json: { "V": ${token} }`).toEqual({ V: token })
    }
  })

  it("takes only JSON's own boolean and null spellings, case for case", async () => {
    expect(await NObjParseNext('V: true', untyped)).toEqual({ V: true })
    expect(await NObjParseNext('V: false', untyped)).toEqual({ V: false })
    expect(await NObjParseNext('V: null', untyped)).toEqual({ V: null })
    for (const token of ['TRUE', 'False', 'NULL'])
      expect(await NObjParseNext(`V: ${token}`, untyped), `${token} is not JSON's spelling`).toEqual({
        V: token,
      })
  })

  it('reads a decimal number and nothing that merely starts one', async () => {
    expect(await NObjParseNext('V: 42', untyped)).toEqual({ V: 42 })
    expect(await NObjParseNext('V: -1.5', untyped)).toEqual({ V: -1.5 })
    expect(await NObjParseNext('V: 1e3', untyped)).toEqual({ V: 1000 })
    expect(await NObjParseNext('V: 0644', untyped), 'a leading zero is a written digit run').toEqual({
      V: 644,
    })
    for (const token of ['0x10', 'Infinity', 'NaN', '1_000', '42 apples'])
      expect(await NObjParseNext(`V: ${token}`, untyped), `${token} is not a decimal number`).toEqual({
        V: token,
      })
  })

  it('gives the same value through either channel, for every token in the set and outside it', async () => {
    const tokens = ['42', '0644', '1e3', '-1.5', '0x10', 'Infinity', 'NaN', 'true', 'TRUE', 'null', 'NULL', 'None', 'nil', 'yes', '是']
    for (const token of tokens) {
      const { line, json } = await bothWays(token)
      expect(json, `{ "V": ${token} } must read like V: ${token}`).toEqual(line)
    }
  })
})

describe('D22: what the ruling leaves alone', () => {
  it('still converts dictionary words under a declared boolean type (D4)', async () => {
    const schema = { type: 'object', properties: { Flag: { type: 'boolean' } } } as const
    expect(await NObjParseNext('Flag: 是', schema)).toEqual({ Flag: true })
    expect(await NObjParseNext('Flag: TRUE', schema)).toEqual({ Flag: true })
  })

  it('still infers the structure a bare schema describes, with values read from the same set (D5)', async () => {
    expect(await NObjParseNext('A: 1\nB: None', {})).toEqual({ A: 1, B: 'None' })
    expect(await NObjParseNext('- 1\n- None', {})).toEqual([1, 'None'])
  })

  it('types nothing on the core profile, declared type or not', async () => {
    const core = { profile: 'core-0.1' } as const
    for (const token of ['42', 'null', 'true', 'None', '是'])
      expect(await NObjParseNext(`V: ${token}`, untyped, core), `core keeps ${token}`).toEqual({
        V: token,
      })
  })
})
