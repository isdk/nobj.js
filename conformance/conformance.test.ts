// SPDX-License-Identifier: Apache-2.0
/**
 * The conformance corpus, executed as ordinary unit tests so that the same
 * command verifies unit tests and spec conformance.
 *
 * The reference implementation lives in ../src/nobj-parse.ts (step S2 done). A third-party
 * implementation plugs in by producing the same results envelope — see report.ts for what it
 * must stamp — and is then merged into the same divergence table.
 *
 * The results file records the fingerprints of what was actually read (corpus + sources +
 * dependency versions), so report.ts can refuse to merge a file that predates a change.
 */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { SUITE, caseOptions, currentStamps, implDeps, isGraded, isProbe, loadCases, revive } from './corpus'
import { NObjParseNext, stringifyNObj } from '../src'

const cases = loadCases()

const IMPL_LABEL = process.env.NOBJ_LABEL ?? 'nobj-ref'
const observed: any[] = []
function record(c: any, actual: any, error?: string, diagnostics?: any[]) {
  observed.push({ id: c.id, profile: c.profile, title: c.title, kind: c.kind ?? 'object', probe: c.probe ?? null, expected: c.expected, actual, diagnostics, error })
}

/** One execution path per example kind; both share the profile-gated options. */
async function runCase(c: any): Promise<{ actual: any; diagnostics: any[] }> {
  const diagnostics: any[] = []
  const options = { ...caseOptions(c), onDiagnostic: (d: any) => diagnostics.push(d) }
  if (c.kind === 'render')
    return { actual: stringifyNObj(c.value, revive(c.schema), options), diagnostics }
  return { actual: await NObjParseNext(c.input, revive(c.schema), options), diagnostics }
}

/** Text comparison ignores trailing whitespace only — indentation is normative. */
function sameText(actual: any, expected: any) {
  return typeof actual === 'string' && actual.replace(/\s+$/, '') === String(expected).replace(/\s+$/, '')
}

afterAll(() => {
  // mirror what a third-party runner must produce so conformance/report.ts can merge both
  const results = observed.map(x => ({
    ...x,
    match:
      x.expected === undefined || x.expected === 'DIVERGENCE_PROBE'
        ? undefined
        : JSON.stringify(x.actual ?? null) === JSON.stringify(x.expected)
  }))
  writeFileSync(
    join(import.meta.dirname!, `results-${IMPL_LABEL}.json`),
    JSON.stringify(
      {
        impl: IMPL_LABEL,
        role: 'reference',
        version: '0.1.0',
        suite: SUITE,
        profiles: ['core-0.1', 'full'],
        kinds: ['object', 'render'],
        via: 'vitest',
        stamps: currentStamps(),
        deps: implDeps(),
        results
      },
      null,
      2
    ) + '\n'
  )
})

const graded = cases.filter(isGraded)
const probes = cases.filter(isProbe)

describe(`conformance: graded cases (${graded.length})`, () => {
  it.each(graded)('$id — $title', async c => {
    let actual: any
    let diagnostics: any[] = []
    try {
      ;({ actual, diagnostics } = await runCase(c))
    } catch (e: any) {
      record(c, undefined, String(e?.message ?? e))
      throw e
    }
    record(c, actual, undefined, diagnostics)
    if (c.kind === 'render') {
      expect(sameText(actual, c.expected)).toBe(true)
    } else {
      expect(actual).toEqual(c.expected)
    }
    if (c.expectedDiagnostics !== undefined)
      expect(diagnostics).toEqual(c.expectedDiagnostics)
  })
})

describe('conformance: open questions (recorded, not judged)', () => {
  if (!probes.length) {
    // Every case is adjudicated. Kept as an assertion so an unadjudicated case cannot
    // slip in silently: it re-opens this suite the moment a probe appears.
    it('no open probes remain in the corpus', () => {
      expect(cases.filter(isProbe)).toEqual([])
    })
  }
  it.each(probes)('$id — $title', async c => {
    // a probe only has to not throw; its value goes into the report
    const { actual: probeActual, diagnostics } = await runCase(c)
    record(c, probeActual, undefined, diagnostics)
    expect(probeActual).toBeDefined()
  })
})
