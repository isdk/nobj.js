// The indent rule and the one tolerance built on it (I-38, ruling D20 in the criteria package).
//
// What is fixed (no switch, both profiles):
//   * an indent unit is one character, so a tab counts as one unit and tabs may be mixed with spaces
//     as long as the lines of one level end up the same width;
//   * a value ends at the next key-shaped line **at the same indent** (ruling D17), so a sibling
//     written one space off is not a key site: it is continuation text of the value above it.
// What the `correctKeyIndent` switch adds (`full` only, off by default):
//   * a line of that kind is re-adopted as the key the Schema declares, and
//   * `indent_mismatch` is reported whether or not anything was corrected.
import { describe, expect, it } from 'vitest'
import { NObjParseNext } from '../src/nobj-parse'
import type { NObjDiagnostic } from '../src/options'

const PERSON = {
  type: 'object',
  properties: { desc: { type: 'string' }, age: { type: 'number' } },
}
const AB = {
  type: 'object',
  properties: { Outer: { type: 'object', properties: { A: { type: 'integer' }, B: { type: 'integer' } } } },
}

/** the diagnostics of one parse, as `code/key/why` triples plus the indent pair */
async function parseWith(text: string, schema: any, options: any = {}) {
  const seen: NObjDiagnostic[] = []
  const value = await NObjParseNext(text, schema, { ...options, onDiagnostic: (d: any) => seen.push(d) })
  return { value, seen }
}
const mismatch = (seen: NObjDiagnostic[]) => seen.filter(d => d.code === 'indent_mismatch') as any[]

describe('an indent unit is one character (I-38)', () => {
  it('a tab is one unit: siblings written with tabs are siblings', async () => {
    expect(await NObjParseNext('Outer:\n\tA: 1\n\tB: 2', AB, { profile: 'core-0.1' })).toEqual({ Outer: { A: 1, B: 2 } })
  })

  it('a tab and two spaces are different widths, so the pair is ragged, not equal', async () => {
    // core-0.1 has no tolerance: the ragged line is continuation text (D17) and an integer value
    // cannot carry it, so the field is lost — the loss is stated in the diagnostic `full` gives.
    expect(await NObjParseNext('Outer:\n  A: 1\n\tB: 2', AB, { profile: 'core-0.1' })).toEqual({ Outer: { A: 1 } })
  })

  it('core-0.1 carries neither the switch nor a report', async () => {
    const { value, seen } = await parseWith('Outer:\n  A: 1\n   B: 2', AB, {
      profile: 'core-0.1',
      correctKeyIndent: true,
    })
    expect(value).toEqual({ Outer: { A: 1 } })
    expect(seen).toEqual([])
  })
})

describe('correctKeyIndent: re-adopt a declared key written at the wrong indent', () => {
  it('off by default, and still reported', async () => {
    const { value, seen } = await parseWith('desc: this is my\n  age: 15', PERSON)
    expect(value).toEqual({ desc: 'this is my\nage: 15' })
    expect(mismatch(seen)).toEqual([
      { code: 'indent_mismatch', what: 'key', key: 'age', line: 2, indent: 2, expectedIndent: 0, fixed: false, why: 'switch_off' },
    ])
  })

  it('a declared key with no other home is corrected: the field comes back', async () => {
    const { value, seen } = await parseWith('desc: this is my\n  age: 15', PERSON, { correctKeyIndent: true })
    expect(value).toEqual({ desc: 'this is my', age: 15 })
    expect(mismatch(seen)).toEqual([
      { code: 'indent_mismatch', what: 'key', key: 'age', line: 2, indent: 2, expectedIndent: 0, fixed: true, why: 'fixed' },
    ])
  })

  it('a string host keeps the line when the key also appears at its own indent: no invention', async () => {
    const { value, seen } = await parseWith('desc: this is my\n  age: 15\nage: 15', PERSON, { correctKeyIndent: true })
    expect(value).toEqual({ desc: 'this is my\nage: 15', age: 15 })
    expect(mismatch(seen).map(d => [d.key, d.fixed, d.why])).toEqual([['age', false, 'duplicate']])
  })

  it('a non-string host has no legitimate continuation, so it is corrected with no duplicate check', async () => {
    const { value, seen } = await parseWith('Outer:\n  A: 1\n   B: 2', AB, { correctKeyIndent: true })
    expect(value).toEqual({ Outer: { A: 1, B: 2 } })
    expect(mismatch(seen).map(d => [d.key, d.indent, d.expectedIndent, d.fixed])).toEqual([['B', 3, 2, true]])
  })

  it('shallower is corrected like deeper: a dedented sibling comes back', async () => {
    const { value, seen } = await parseWith('Outer:\n    A: 1\n  B: 2', AB, { correctKeyIndent: true })
    expect(value).toEqual({ Outer: { A: 1, B: 2 } })
    expect(mismatch(seen).map(d => [d.key, d.indent, d.expectedIndent, d.fixed])).toEqual([['B', 2, 4, true]])
  })

  it('when both a ragged and a correct line name the same key, the text order still decides', async () => {
    const { value } = await parseWith('Outer:\n  A: 1\n   B: 2\n  B: 3', AB, { correctKeyIndent: true })
    expect(value).toEqual({ Outer: { A: 1, B: 3 } })
  })

  it('a key the Schema does not declare is never re-adopted, and says nothing', async () => {
    const { value, seen } = await parseWith('desc: this is my\n  zzz: 9', PERSON, { correctKeyIndent: true })
    expect(value).toEqual({ desc: 'this is my\nzzz: 9' })
    expect(mismatch(seen)).toEqual([])
  })

  it('a key declared one level up is not pulled across the level', async () => {
    const schema = {
      type: 'object',
      properties: {
        Outer: {
          type: 'object',
          properties: { Nested: { type: 'object', properties: { C: { type: 'integer' } } }, Tail: { type: 'integer' } },
        },
      },
    }
    const { value, seen } = await parseWith('Outer:\n  Nested:\n      C: 3\n    Tail: 9', schema, {
      correctKeyIndent: true,
    })
    // inside `Nested` the name `Tail` is not declared, so it is an ordinary undeclared key there
    expect(value).toEqual({ Outer: { Nested: { C: 3 } } })
    expect(mismatch(seen)).toEqual([])
  })

  it('a host the Schema makes a container keeps its deeper lines: that is nesting, not a mistake', async () => {
    const schema = {
      type: 'object',
      properties: {
        Nested: {
          type: 'object',
          properties: { C: { type: 'object', properties: { D: { type: 'integer' } } }, E: { type: 'integer' } },
        },
      },
    }
    const { value, seen } = await parseWith('Nested:\n   C:\n      E: 1', schema, { correctKeyIndent: true })
    expect(value).toEqual({ Nested: { C: { E: 1 } } })
    expect(mismatch(seen)).toEqual([])
  })
})

describe('ragged list items are reported, never rebuilt', () => {
  const ROWS = {
    type: 'object',
    properties: { Rows: { type: 'array', items: { type: 'object', properties: { ID: { type: 'integer' } } } } },
  }
  const RAGGED = 'Rows:\n  - ID: 1\n   - ID: 2'
  const REPORT = { code: 'indent_mismatch', what: 'item', key: null, line: 3, indent: 3, expectedIndent: 2, fixed: false, why: 'array_item' }

  it('a deeper bullet under an object-item list is reported, and the switch rebuilds nothing', async () => {
    const off = await parseWith(RAGGED, ROWS)
    const on = await parseWith(RAGGED, ROWS, { correctKeyIndent: true })
    // One item is kept and one is not: that is the loss the report exists for. The switch changes
    // nothing, because re-adopting a bullet has no declared name behind it to vouch for the line.
    expect(on.value).toEqual(off.value)
    expect(mismatch(off.seen)).toEqual([REPORT])
    expect(mismatch(on.seen)).toEqual([REPORT])
  })

  it('a declared key behind a list marker is never re-adopted, and the object layer says nothing', async () => {
    // The report for a marker line belongs to the list layer; an object that swallowed one into a
    // scalar value stays quiet rather than reporting the same line twice from two levels.
    const { value, seen } = await parseWith('Outer:\n  A: 1\n   - B: 2', AB, { correctKeyIndent: true })
    expect(value).toEqual({ Outer: { A: 1 } })
    expect(mismatch(seen)).toEqual([])
  })

  it('core-0.1 says nothing about a ragged bullet either', async () => {
    const { seen } = await parseWith(RAGGED, ROWS, { profile: 'core-0.1', correctKeyIndent: true })
    expect(mismatch(seen)).toEqual([])
  })

  it('a nested array (`- - x`, then the next inner item indented) is not a mismatch', async () => {
    const matrix = { type: 'object', properties: { Matrix: { type: 'array', items: { type: 'array', items: { type: 'string' } } } } }
    const { seen } = await parseWith('Matrix:\n  - - a1\n    - a2\n  - - b1\n    - b2', matrix, { correctKeyIndent: true })
    expect(mismatch(seen)).toEqual([])
  })
})
