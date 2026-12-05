/**
 * Ruling D15 says a backslash is content: inside a quoted value only the escapes strict JSON defines
 * decode, and every other backslash stays exactly as written. Ruling D13 says a tolerance the caller
 * cannot see is not an implementation — so where the reader declines to decode, it leaves a record.
 *
 * `@isdk/json-repair` already flags this event on the pseudo-JSON rung (`invalid-escape`). NObj used
 * to drop that flag, so which channel happened to read the bytes decided whether a caller watching
 * for bad escapes could see one — the same channel-decides-semantics fault I-25 describes.
 */
import { describe, expect, it } from 'vitest'
import { NObjParseNext } from '../src/nobj-parse'
import type { NObjDiagnostic } from '../src/options'

const schema = { type: 'object', properties: { Note: { type: 'string' } } } as const

type InvalidEscape = Extract<NObjDiagnostic, { code: 'invalid_escape' }>

function collect(profile: 'full' | 'core-0.1' = 'full', extra: Record<string, unknown> = {}) {
  const seen: NObjDiagnostic[] = []
  return {
    seen,
    bad: () => seen.filter(d => d.code === 'invalid_escape') as InvalidEscape[],
    options: { profile, ...extra, onDiagnostic: (d: NObjDiagnostic) => { seen.push(d) } },
  }
}

describe('a backslash JSON does not define is kept, and the keeping is recorded', () => {
  it('a quoted value with `\\U` says so once, and keeps both bytes', async () => {
    const c = collect()
    expect(await NObjParseNext('Note: "C:\\Users"', schema, c.options)).toEqual({ Note: 'C:\\Users' })
    expect(c.bad()).toEqual([{ code: 'invalid_escape', line: 1, escapes: ['\\U'] }])
  })

  it('the same sequence twice in one value is one record', async () => {
    const c = collect()
    expect(await NObjParseNext('Note: "\\d+ \\d"', schema, c.options)).toEqual({ Note: '\\d+ \\d' })
    expect(c.bad()).toEqual([{ code: 'invalid_escape', line: 1, escapes: ['\\d'] }])
  })

  it('a `\\u` that is not four hex digits is recorded, and the text stays', async () => {
    const c = collect()
    expect(await NObjParseNext('Note: "caf\\uZZZZ"', schema, c.options)).toEqual({ Note: 'caf\\uZZZZ' })
    expect(c.bad()).toEqual([{ code: 'invalid_escape', line: 1, escapes: ['\\u'] }])
  })

  it('a lone trailing backslash is recorded', async () => {
    const c = collect()
    expect(await NObjParseNext('Note: "tail\\"', schema, c.options)).toEqual({ Note: 'tail\\' })
    expect(c.bad()).toEqual([{ code: 'invalid_escape', line: 1, escapes: ['\\'] }])
  })

  it('the record names the line the value sits on, not the field above it', async () => {
    const c = collect()
    expect(await NObjParseNext('Title: x\nNote: "C:\\Users"', schema, c.options)).toEqual({
      Title: 'x',
      Note: 'C:\\Users',
    })
    expect(c.bad()).toEqual([{ code: 'invalid_escape', line: 2, escapes: ['\\U'] }])
  })
})

describe('what is not this event', () => {
  it('every escape strict JSON defines decodes, and nothing is said', async () => {
    const c = collect()
    expect(await NObjParseNext('Note: "line1\\nline2 \\u00e9 \\\\ \\"q\\""', schema, c.options)).toEqual({
      Note: 'line1\nline2 é \\ "q"',
    })
    expect(c.bad()).toEqual([])
  })

  it('an unquoted value keeps its backslashes and stays out of the record (D15)', async () => {
    const c = collect()
    expect(await NObjParseNext('Note: C:\\Users', schema, c.options)).toEqual({ Note: 'C:\\Users' })
    expect(c.bad()).toEqual([])
  })

  it('the backslash that protected a separator is the splitter\'s, not an escape', async () => {
    const c = collect()
    const sep = { type: 'array', 'x-sep': /;/, items: { type: 'string' } }
    expect(await NObjParseNext('L: "a\\;b";c\\d', { type: 'object', properties: { L: sep } }, c.options)).toEqual({
      L: ['a;b', 'c\\d'],
    })
    expect(c.bad()).toEqual([])
  })

  it('`core-0.1` decodes the same escapes and reports nothing', async () => {
    const c = collect('core-0.1')
    expect(await NObjParseNext('Note: "C:\\Users"', schema, c.options)).toEqual({ Note: 'C:\\Users' })
    expect(c.seen).toEqual([])
  })
})

describe('the pseudo-JSON rung reports the same event under the same name', () => {
  it('the library\'s `invalid-escape` flag is forwarded, not dropped', async () => {
    const c = collect('full', { channel: 'repair' })
    expect(await NObjParseNext('{ Note: "C:\\Users" }', schema, c.options)).toEqual({ Note: 'C:\\Users' })
    expect(c.bad()).toEqual([{ code: 'invalid_escape', line: 1, escapes: ['\\U'] }])
  })

  it('a valid escape on that rung is still silent', async () => {
    const c = collect('full', { channel: 'repair' })
    expect(await NObjParseNext('{ Note: "line1\\nline2" }', schema, c.options)).toEqual({ Note: 'line1\nline2' })
    expect(c.bad()).toEqual([])
  })

  it('a bare value on that rung is out of scope too, as the library leaves it', async () => {
    const c = collect('full', { channel: 'repair' })
    expect(await NObjParseNext('{ Note: C:\\Users }', schema, c.options)).toEqual({ Note: 'C:\\Users' })
    expect(c.bad()).toEqual([])
  })
})
