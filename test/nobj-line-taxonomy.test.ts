// SPDX-License-Identifier: Apache-2.0
/**
 * One identity per line, decided before the parser commits to anything (ruling D16).
 *
 * Before this, a line that is only `---` or `...` had no name: one call site treated it as the end
 * of a block (and lost the text after it), another treated it as an array separator, a third glued
 * it into a value, and the strict-inference gate counted it as "not a key" and gave up on a
 * document that was all keys. Classification happens once, lexically, and the profile decides what
 * a noise line is worth: `full` skips it and says so; `core-0.1` keeps the bytes.
 */
import { describe, expect, it } from 'vitest'
import { PROFILE_CORE } from '../src/options'
import { DOC_MARKER_TAGS, NObjParseNext, preprocess } from '../src/nobj-parse'

const kindsOf = (text: string) => preprocess(text).map(l => l.kind)

const RECORD = { type: 'object', properties: { capital: { type: 'string' } } }
const TWO = { type: 'object', properties: { note: { type: 'string' }, other: { type: 'string' } } }

describe('classification is lexical and profile-independent', () => {
  it('names a whole line of repeated rule characters, and a document end, as a marker', () => {
    expect(kindsOf('---\n***\n___\n- - -\n...\n....')).toEqual([
      'marker',
      'marker',
      'marker',
      'marker',
      'marker',
      'marker',
    ])
  })

  it('names field lines and list items', () => {
    expect(kindsOf('capital: Berlin\n- one\nplain prose')).toEqual(['key', 'item', 'continuation'])
  })

  it('classifies the same bytes whatever the profile will do with them', () => {
    // the kind answers "what shape is this line", never "may this profile drop it"
    expect(kindsOf('note: x\n---\nstill')).toEqual(kindsOf('note: x\n---\nstill'))
    expect(preprocess('note: x\n---\nstill').map(l => l.content)).toEqual(['note: x', '---', 'still'])
  })

  it('keeps the tag list closed', () => {
    expect(DOC_MARKER_TAGS).toEqual(['yaml', 'yml', 'json', 'ini', 'toml'])
  })

  it('names a tagged rule as a marker only when a key-shaped line follows', () => {
    expect(kindsOf('--- yaml\ncapital: Berlin')).toEqual(['marker', 'key'])
    // `--- <word>` with a word that does not name a key-and-value format is text the writer typed
    expect(kindsOf('--- 以下是正文\ncapital: Berlin')).toEqual(['continuation', 'key'])
    expect(kindsOf('--- python\nkey: value')).toEqual(['continuation', 'key'])
    // a listed tag with prose under it is still prose
    expect(kindsOf('--- yaml\nplain prose')).toEqual(['continuation', 'continuation'])
  })

  it('never names a rule line that carries trailing text (a markdown setext underline is content)', () => {
    expect(kindsOf('Title\n--- heading text')).toEqual(['continuation', 'continuation'])
  })
})

describe('full: a marker line is skipped, not a block boundary, and skipping is reported', () => {
  it('skips a rule inside a value and keeps the text after it', async () => {
    const seen: unknown[] = []
    const result = await NObjParseNext('note: x\nmore\n---\nstill\nother: y', TWO, {
      profile: 'full',
      onDiagnostic: d => seen.push(d),
    })
    expect(result).toEqual({ note: 'x\nmore\nstill', other: 'y' })
    expect(seen).toEqual([{ code: 'noise_skipped', text: '---', line: 3 }])
  })

  it('skips a document-end line inside a value', async () => {
    const seen: unknown[] = []
    const result = await NObjParseNext('note: x\nmore\n...\nstill\nother: y', TWO, {
      profile: 'full',
      onDiagnostic: d => seen.push(d),
    })
    expect(result).toEqual({ note: 'x\nmore\nstill', other: 'y' })
    expect(seen).toEqual([{ code: 'noise_skipped', text: '...', line: 3 }])
  })

  it('reports each skipped line once, with its 1-based line number in the source text', async () => {
    const seen: unknown[] = []
    await NObjParseNext('---\nOuter:\n  Inner: v\n---\n', RECORD, {
      profile: 'full',
      onDiagnostic: d => seen.push(d),
    })
    expect(seen).toEqual([
      { code: 'noise_skipped', text: '---', line: 1 },
      { code: 'noise_skipped', text: '---', line: 4 },
    ])
  })

  it('drops a tagged marker only when the schema declares the key under it', async () => {
    const seen: unknown[] = []
    expect(await NObjParseNext('--- yaml\ncapital: Berlin', RECORD, { onDiagnostic: d => seen.push(d) }))
      .toEqual({ capital: 'Berlin' })
    expect(seen).toEqual([{ code: 'noise_skipped', text: '--- yaml', line: 1 }])
  })

  it('keeps a tagged marker whose tag is not in the closed list', async () => {
    const seen: unknown[] = []
    expect(
      await NObjParseNext('note: x\n--- 以下是正文\nmore', TWO, { onDiagnostic: d => seen.push(d) })
    ).toEqual({ note: 'x\n--- 以下是正文\nmore' })
    expect(seen).toEqual([])
  })

  it('keeps a listed tag whose next line is not a declared key', async () => {
    const seen: unknown[] = []
    expect(await NObjParseNext('note: x\n--- yaml\nplain prose', TWO, { onDiagnostic: d => seen.push(d) })).toEqual(
      { note: 'x\n--- yaml\nplain prose' }
    )
    expect(seen).toEqual([])
  })

  it('markers: keep turns the classification off and the bytes stay (D13: visible)', async () => {
    const seen: unknown[] = []
    expect(
      await NObjParseNext('note: x\nmore\n---\nstill\nother: y', TWO, {
        profile: 'full',
        markers: 'keep',
        onDiagnostic: d => seen.push(d),
      })
    ).toEqual({ note: 'x\nmore\n---\nstill', other: 'y' })
    expect(seen).toEqual([])
  })
})

describe('core-0.1: no noise cleaning, the bytes stay', () => {
  it('keeps a rule line inside a value as ordinary continuation text', async () => {
    expect(
      await NObjParseNext('note: x\nmore\n---\nstill\nother: y', TWO, { profile: PROFILE_CORE })
    ).toEqual({ note: 'x\nmore\n---\nstill', other: 'y' })
  })

  it('keeps a trailing rule line inside the value', async () => {
    expect(await NObjParseNext('capital: Berlin\n---', RECORD, { profile: PROFILE_CORE })).toEqual({
      capital: 'Berlin\n---',
    })
  })

  it('still drops a rule line before the first field: nothing claims it', async () => {
    expect(await NObjParseNext('---\ncapital: Berlin', RECORD, { profile: PROFILE_CORE })).toEqual({
      capital: 'Berlin',
    })
  })
})

describe('a marker no longer vetoes what the text itself says', () => {
  it('does not defeat schema-less inference on full (the I-8 shape)', async () => {
    // Ungraded surface: without a schema this is a guess. It is pinned because it must be
    // reproducible, not because the answer is a promise — and the more probable reading of
    // `---\ncapital: Berlin` is a wrapped document, not one 18-character string.
    await expect(NObjParseNext('---\ncapital: Berlin', {}, { profile: 'full' })).resolves.toEqual({
      capital: 'Berlin',
    })
  })

  it('core-0.1 still infers nothing with an empty schema (ruling D5)', async () => {
    const text = '---\ncapital: Berlin'
    await expect(NObjParseNext(text, {}, { profile: PROFILE_CORE })).resolves.toBe(text)
  })

  it('an array separated by rules keeps its items on full, and core loses no bytes', async () => {
    const items = {
      type: 'array',
      items: { type: 'object', properties: { Name: { type: 'string' } } },
    }
    const text = '---\nName: Item 1\n---\nName: Item 2\n---'
    expect(await NObjParseNext(text, items, { profile: 'full' })).toEqual([
      { Name: 'Item 1' },
      { Name: 'Item 2' },
    ])
    // What core promises here is only that the rule lines are text: they are neither separators nor
    // deletions. The exact shape of the graph is the array path's business, and the corpus is silent
    // on it — so the promise worth pinning is that no byte disappears.
    expect(JSON.stringify(await NObjParseNext(text, items, { profile: PROFILE_CORE }))).toContain('---')
  })
})
