// SPDX-License-Identifier: Apache-2.0
/**
 * The round-trip property: for every graded parse case in the corpus,
 * `parse(stringify(parse(text))) === parse(text)`.
 *
 * Asserted over every graded case of the conformance corpus — core and full alike.
 */
import { describe, expect, it } from 'vitest'
import { NObjParseNext, stringifyNObj } from '../src'
import { caseOptions, isGraded, isProbe, loadCases, revive } from '@isdk/nobj-conformance'

const cases = loadCases()

const parseCases = cases.filter(c => c.input !== undefined && isGraded(c) && !isProbe(c) && c.kind !== 'render')

/*
 * No exception list: with the writer emitting the core shape (nested arrays as
 * `- - a1`, quoting where reading needs it) and the reader preferring explicit list
 * markers over `x-sep` inference, every graded case in the corpus round-trips —
 * core and full alike. If a future case regresses, it fails here with no escape hatch.
 */
function options(c: any) {
  return caseOptions(c)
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
