// SPDX-License-Identifier: Apache-2.0
/**
 * A write that stops mid-bracket — the max-tokens shape (ruling D28, ISSUES I-49).
 *
 * The gate used to ask for brackets at **both ends**, so the one shape `dangling` is for never
 * reached the repair rung: `{ A: x, B:` came back `{}` with nothing reported, and read exactly like
 * "this output names none of our fields" when it means "this output was cut off". Measured on cut
 * recorded replies: 10.4% of the fields come back today, 220 of 256 cut samples read as `{}`.
 *
 * Ruling: the rung is also asked when the body opens a bracket and never closes it, decided by the
 * repair library's own scan; the cut is reported (`output_truncated`); and a member the cut created
 * is never filled with a shape (`emptyValue` is not a licence to finish the model's sentence).
 */
import { describe, expect, it } from 'vitest'
import { NObjParseNext } from '../src/nobj-parse'

const RECORD = {
  type: 'object',
  properties: {
    A: { type: 'string' },
    B: { type: 'string' },
    L: { type: 'array', items: { type: 'string' } },
    O: { type: 'object', properties: { K: { type: 'string' } } },
    Country: { type: 'string' },
    Note: { type: 'string' },
    Tags: { type: 'array', items: { type: 'string' } },
    Outer: { type: 'object', properties: { A: { type: 'integer' }, B: { type: 'integer' } } },
  },
}
const LIST = { type: 'array', items: { type: 'object', properties: { A: { type: 'string' } } } }

/** Parse and keep what the reader said, so a value and its report are asserted together. */
async function read(text: string, schema: any = RECORD, options: any = {}) {
  const diagnostics: any[] = []
  const value = await NObjParseNext(text, schema, { profile: 'full', ...options, onDiagnostic: (d: any) => diagnostics.push(d) })
  return { value, diagnostics }
}

describe('a document the output never finished reaches the repair rung', () => {
  it('reads the members that did arrive, instead of answering {}', async () => {
    expect((await read('{ A: x, B:')).value).toEqual({ A: 'x' })
    expect((await read('{ "A": "x", "B":')).value).toEqual({ A: 'x' })
    expect((await read('{A: x,\n B:')).value).toEqual({ A: 'x' })
    expect((await read('{ A: x, B: y')).value).toEqual({ A: 'x', B: 'y' })
    // the cut fell after a finished member: every member that arrived is read
    expect((await read('{ A: x, B: y, Country: z')).value).toEqual({ A: 'x', B: 'y', Country: 'z' })
  })

  it('reads a list cut open the same way', async () => {
    expect((await read('[ { A: x,', LIST)).value).toEqual([{ A: 'x' }])
  })

  it('keeps the nesting the brackets state', async () => {
    // the line channel read this flat — the brackets were the structure claim, and the rung honours them
    expect((await read('{ Outer:\n  A: 1\n  B: 2')).value).toEqual({ Outer: { A: 1, B: 2 } })
  })

  it('reaches a cut document the model wrapped in prose', async () => {
    const { value, diagnostics } = await read('Sure:\n{ A: x, B:')
    expect(value).toEqual({ A: 'x' })
    expect(diagnostics).toContainEqual({ code: 'json_text_dropped', text: 'Sure:' })
  })
})

describe('brackets that balance stay in the line channel', () => {
  // The second half of the gate is decided by bracket balance, not by "a line starts with a bracket":
  // each of these was destroyed by the line-shape version of the rule, measured.
  it('leaves numbered items alone', async () => {
    const { value, diagnostics } = await read('[1] First item\n[2] Second item')
    expect(value).toEqual({})
    expect(diagnostics).toEqual([])
  })

  it('leaves a bracketed label alone', async () => {
    expect((await read('[Note]: see below\nCountry: France')).value).toEqual({ Country: 'France' })
  })

  it('leaves a bracket inside a value alone', async () => {
    expect((await read('Tags: [a, b')).value).toEqual({ Tags: ['a, b'] })
    expect((await read('Country: France\nNote: see [1')).value).toEqual({ Country: 'France', Note: 'see [1' })
  })
})

describe('a cut inside a fence reaches the rung too', () => {
  // The fence path used to end the run: no closing marker, or a block the extractor could not read,
  // and the bytes went to the line channel. A fence the output never closed is the same cut (D28).
  it('reads the members that arrived and names the marker it dropped', async () => {
    const { value, diagnostics } = await read('```json\n{ Country: France, Capital:')
    expect(value).toEqual({ Country: 'France' })
    expect(diagnostics).toEqual([
      { code: 'json_text_dropped', text: '```json' },
      { code: 'output_truncated', line: 2, keys: ['Capital'], dropped: [] },
    ])
  })

  it('reports the cut inside a closed fence, at the line the repair read', async () => {
    const { value, diagnostics } = await read('```json\n{ Country: France, Capital:\n```')
    expect(value).toEqual({ Country: 'France' })
    expect(diagnostics).toEqual([{ code: 'output_truncated', line: 1, keys: ['Capital'], dropped: [] }])
  })

  it('still refuses to rescue a fence the caller turned off (D13)', async () => {
    const { value, diagnostics } = await read('```json\n{ Country: France, Capital:', RECORD, { fences: 'off' })
    expect(diagnostics).not.toContainEqual({ code: 'output_truncated' })
    expect(value).toEqual({})
  })
})

describe('the cut is recorded', () => {
  it('names the member the text ran out behind', async () => {
    const { diagnostics } = await read('{ A: x, B:')
    expect(diagnostics).toEqual([{ code: 'output_truncated', line: 1, keys: ['B'], dropped: [] }])
  })

  it('names the text the cut took, and does not call it wrapper prose', async () => {
    const { diagnostics } = await read('{ "A": "x", "B')
    expect(diagnostics).toEqual([{ code: 'output_truncated', line: 1, keys: [], dropped: ['"B'] }])
    expect(diagnostics.map(d => d.code)).not.toContain('json_text_dropped')
  })

  it('reports the prose wrapper and the cut as two things', async () => {
    const { diagnostics } = await read('Sure:\n{ A: x, B:')
    expect(diagnostics).toEqual([
      { code: 'json_text_dropped', text: 'Sure:' },
      { code: 'output_truncated', line: 2, keys: ['B'], dropped: [] },
    ])
  })

  it('says nothing about a document that closed', async () => {
    expect((await read('{ A: x, B: y }')).diagnostics).toEqual([])
    expect((await read('{ A: x, L: }')).diagnostics).toEqual([])
  })

  it('says nothing when the caller turned the rung or the locating off', async () => {
    // the bytes say the same thing, but the channel that reads them was declined: reading nothing
    // back is not an error (D6), and the tolerance the caller refused is not one to bill them for.
    expect((await read('{ A: x, B:', RECORD, { locate: false })).diagnostics).toEqual([])
    expect((await read('{ A: x, B:', RECORD, { pseudoJson: 'off' })).diagnostics).toEqual([])
  })

  it('says nothing on core-0.1, where the contract layer owns reporting (D13)', async () => {
    const diagnostics: any[] = []
    const value = await NObjParseNext('{ A: x, B:', RECORD, { profile: 'core-0.1', onDiagnostic: d => diagnostics.push(d) })
    expect(value).toEqual({})
    expect(diagnostics).toEqual([])
  })
})

describe('the cut does not get an invented shape', () => {
  // A member the text ran out behind is not a member the model named and left empty (D26). Filling
  // it would finish the model's sentence for it — so it stays absent, under every `emptyValue`.
  it('null does not write null for a member the cut created', async () => {
    const { value, diagnostics } = await read('{ A: x, B:', RECORD, { emptyValue: 'null' })
    expect(value).toEqual({ A: 'x' })
    expect(diagnostics).toEqual([{ code: 'output_truncated', line: 1, keys: ['B'], dropped: [] }])
  })

  it('byType does not write an empty list for a member the cut created', async () => {
    expect((await read('{ A: x, L:', RECORD, { emptyValue: 'byType' })).value).toEqual({ A: 'x' })
  })

  it('raw does not write an empty string for a member the cut created', async () => {
    expect((await read('{ A: x, B:', RECORD, { emptyValue: 'raw' })).value).toEqual({ A: 'x' })
  })

  it('the container a cut opened stays a container', async () => {
    const { value, diagnostics } = await read('{ A: x, O: { K:', RECORD, { emptyValue: 'byType' })
    expect(value).toEqual({ A: 'x', O: {} })
    expect(diagnostics).toEqual([{ code: 'output_truncated', line: 1, keys: ['K'], dropped: [] }])
  })

  it('a member the model left empty is still settled, in the same text (D26/D27)', async () => {
    expect((await read('{ A:, B: x }', RECORD, { emptyValue: 'null' })).value).toEqual({ A: null, B: 'x' })
    expect((await read('{ A: x, L: }', RECORD, { emptyValue: 'byType' })).value).toEqual({ A: 'x', L: [] })
    // one text, both kinds: `A:` is a statement the model made, `B:` is where the cut fell
    const { value, diagnostics } = await read('{ A:, B:', RECORD, { emptyValue: 'null' })
    expect(value).toEqual({ A: null })
    expect(diagnostics).toEqual([{ code: 'output_truncated', line: 1, keys: ['B'], dropped: [] }])
  })
})
