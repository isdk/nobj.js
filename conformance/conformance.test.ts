// SPDX-License-Identifier: Apache-2.0
/**
 * The conformance corpus, executed as ordinary unit tests so that the same command verifies unit
 * tests and spec conformance.
 *
 * The engineering implementation lives in ../src. A third-party implementation plugs in by
 * producing the same results envelope — see report.ts for what it must stamp — and is then merged
 * into the same divergence table.
 *
 * This file asserts per case and writes one envelope into the git-ignored run-log directory
 * (`conformance/.out/`). Run logs are outputs: they are never read back as evidence, which is how
 * I-31 happened. The envelope still carries the fingerprints of everything it read, so report.ts
 * can refuse to merge one that predates a corpus or source change.
 */
import { afterAll, describe, expect, it } from 'vitest'
import { caseMatches, isGraded, isProbe, loadCases } from '@isdk/nobj-conformance'
import { refEnvelopeOf, refLabel, refRow, runRefCase, writeEnvelope, type Row } from './run-ref'

const cases = loadCases()
const observed: Row[] = []

afterAll(() => {
  // what a third-party runner must produce, so conformance/report.ts can merge both implementations
  writeEnvelope(refEnvelopeOf(refLabel(), observed))
})

const graded = cases.filter(isGraded)
const probes = cases.filter(isProbe)

describe(`conformance: graded cases (${graded.length})`, () => {
  it.each(graded)('$id — $title', async c => {
    let actual: any
    let diagnostics: unknown[] = []
    try {
      ;({ actual, diagnostics } = await runRefCase(c))
    } catch (e: any) {
      observed.push(refRow(c, undefined, [], String(e?.message ?? e)))
      throw e
    }
    observed.push(refRow(c, actual, diagnostics))
    // the same predicate the envelope records: the assertion and the report verdict must not be
    // two different comparisons (key order once made them disagree)
    expect(caseMatches(actual, c.expected)).toBe(true)
    if (c.expectedDiagnostics !== undefined) expect(diagnostics).toEqual(c.expectedDiagnostics)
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
    const { actual, diagnostics } = await runRefCase(c)
    observed.push(refRow(c, actual, diagnostics))
    expect(actual).toBeDefined()
  })
})
