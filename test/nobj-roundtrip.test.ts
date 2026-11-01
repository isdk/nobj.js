// SPDX-License-Identifier: Apache-2.0
/**
 * The round-trip property: for every graded parse case in the corpus,
 * `parse(stringify(parse(text))) === parse(text)`.
 *
 * Asserted over every graded case of the conformance corpus — core and full alike.
 */
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { NObjParseNext, stringifyNObj } from '../src'

const dir = join(import.meta.dirname!, '..', 'conformance', 'cases')
const cases: any[] = readdirSync(dir)
  .filter(f => f.endsWith('.json'))
  .sort()
  .flatMap(f => JSON.parse(readFileSync(join(dir, f), 'utf-8')).cases)

/** x-sep is stored as text in the corpus; revive it like the conformance runner does. */
function revive(v: any): any {
  if (Array.isArray(v))
    return v.map(revive)
  if (v && typeof v === 'object') {
    const out: any = {}
    for (const [k, val] of Object.entries(v))
      out[k] = revive(val)
    if (typeof out['x-sep'] === 'string' && /^\/.*\/[a-z]*$/.test(out['x-sep'])) {
      const last = out['x-sep'].lastIndexOf('/')
      out['x-sep'] = new RegExp(out['x-sep'].slice(1, last), out['x-sep'].slice(last + 1))
    }
    return out
  }
  return v
}

const parseCases = cases.filter(c => c.input !== undefined && c.expected !== undefined && c.expected !== 'DIVERGENCE_PROBE' && !c.descriptive)

/*
 * No exception list: with the writer emitting the core shape (nested arrays as
 * `- - a1`, quoting where reading needs it) and the reader preferring explicit list
 * markers over `x-sep` inference, every graded case in the corpus round-trips —
 * core and full alike. If a future case regresses, it fails here with no escape hatch.
 */
function options(c: any) {
  return { profile: c.profile, ...(c.options ?? {}) }
}

async function roundTrips(c: any) {
  const schema = revive(c.schema)
  const first = await NObjParseNext(c.input, schema, options(c))
  const text = stringifyNObj(first, schema, options(c))
  const second = await NObjParseNext(text, schema, options(c))
  return { first, text, second }
}

describe(`round trip: parse(stringify(parse(text))) === parse(text) — ${parseCases.length} corpus cases`, () => {
  it.each(parseCases)('$id — $title', async c => {
    const { first, second } = await roundTrips(c)
    expect(second).toEqual(first)
  })
})
