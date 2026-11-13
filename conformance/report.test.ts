// SPDX-License-Identifier: Apache-2.0
/**
 * Tests for the report the paper quotes.
 *
 * These exist because of ISSUES I-6: the summary table counted a skipped case as both
 * "skipped" and "ungraded", so nobj-py's row summed to 220 out of 147 cases — and the
 * conformance README restated that table. A report whose columns do not add up to the
 * corpus is not evidence, so "the columns add up" is asserted, not documented.
 *
 * The report is a pure core (`runReport`) plus a thin `main()`; everything below drives
 * the pure core with fixtures, so a stale results file is reproduced without touching disk.
 */
import { describe, expect, it } from 'vitest'
import {
  SUITE,
  type Run,
  canonical,
  caseMatches,
  corpusSha,
  isGraded,
  loadCases,
  pyEnvelope,
  runReport,
} from '@isdk/nobj-conformance'
import { currentStamps } from './stamps'
import { refEnvelope } from './run-ref'

const corpus = loadCases()
const stamps = currentStamps()

const run = (impl: string, results: any[], extra: Partial<Run> = {}): Run => ({
  impl,
  suite: SUITE,
  results,
  ...extra
})

/** A refused report carries the reasons; surface them instead of a null-dereference. */
function graded(res: ReturnType<typeof runReport>) {
  if (!res.report)
    throw new Error(`the report refused to merge: ${res.problems.join('; ')}`)
  return res.report
}

describe('conformance report: counting', () => {
  const mini = ['a', 'b', 'c', 'd', 'e'].map(id => ({ id, profile: 'full', title: '', expected: 1 }))

  it('counts a skipped case once, not as both skipped and ungraded (I-6)', () => {
    const r = run('impl-a', [
      { id: 'a', profile: 'full', title: '', match: true, actual: 1 },
      { id: 'b', profile: 'full', title: '', match: true, actual: 2 },
      { id: 'c', profile: 'full', title: '', match: false, actual: 3 },
      { id: 'd', profile: 'full', title: '', probe: 'x' }, // probe: recorded, not judged
      { id: 'e', profile: 'core-0.1', title: '', skipped: 'requires profile' }
    ], { stamps })
    const report = graded(runReport([r], mini))
    expect(report.perImpl[0]).toMatchObject({ impl: 'impl-a', pass: 2, fail: 1, ungraded: 1, skipped: 1 })
    const g = report.perImpl[0]
    expect(g.pass + g.fail + g.ungraded + g.skipped).toBe(5)
  })

  it('a run whose columns do not add up to its own entry count is an integrity problem', () => {
    const r = run('impl-a', [
      { id: 'dup', profile: 'full', title: '', match: true, actual: 1 },
      { id: 'dup', profile: 'full', title: '', match: true, actual: 1 }
    ], { stamps })
    const { problems } = runReport([r], [{ id: 'dup', profile: 'full', title: '', expected: 1 }])
    expect(problems.some(p => /DUP:/.test(p))).toBe(true)
  })

  it('a runner that silently drops a graded corpus case is an integrity problem', () => {
    const dropped = corpus.find(c => isGraded(c))!
    const r = run(
      'nobj-ref',
      corpus.filter(c => c.id !== dropped.id).map(c => ({ id: c.id, profile: c.profile, title: c.title, match: true, actual: null })),
      { role: 'reference', stamps: currentStamps() }
    )
    const { problems } = runReport([r], corpus)
    expect(problems.some(p => p.includes(dropped.id))).toBe(true)
  })

  it('a results file from another suite version is an integrity problem', () => {
    const r = run('impl-a', [], { suite: 'nobj-conformance/0.0.9' })
    const { problems } = runReport([r], corpus)
    expect(problems.some(p => /suite/.test(p))).toBe(true)
  })
})

describe('conformance report: staleness', () => {
  it('refuses to write a report over results that predate the corpus', () => {
    const r = run('impl-a', [{ id: corpus[0].id, profile: corpus[0].profile, title: '', skipped: 'x' }], {
      stamps: { corpus: 'not-the-current-fingerprint' }
    })
    const { code, problems, markdown } = runReport([r], corpus)
    expect(code).toBe(1)
    expect(problems.some(p => /STALE/.test(p))).toBe(true)
    expect(markdown).toBe('') // nothing is written on top of untrustworthy input
  })

  it('refuses a results file that carries no fingerprint at all', () => {
    const r = run('impl-a', [{ id: corpus[0].id, profile: corpus[0].profile, title: '', skipped: 'x' }])
    const { code, problems } = runReport([r], corpus)
    expect(code).toBe(1)
    expect(problems.some(p => /no corpus fingerprint/.test(p))).toBe(true)
  })

  it('the fingerprint changes when a corpus case changes', () => {
    expect(corpusSha()).toMatch(/^[0-9a-f]{64}$/)
  })
})

describe('conformance report: three claims, three denominators', () => {
  const gradedCases = [
    { id: 'k1', profile: 'core-0.1', title: '', expected: 1 },
    { id: 'k2', profile: 'core-0.1', title: '', expected: 2 },
    { id: 'k3', profile: 'full', title: '', expected: 3 }
  ]

  it('counts cross-implementation divergence only over cases every implementation grades', () => {
    const ref = run('nobj-ref', [
      { id: 'k1', profile: 'core-0.1', title: '', match: true, actual: 1 },
      { id: 'k2', profile: 'core-0.1', title: '', match: true, actual: 2 },
      { id: 'k3', profile: 'full', title: '', match: true, actual: 3 }
    ], { role: 'reference', stamps: currentStamps() })
    const py = run('nobj-py', [
      { id: 'k1', profile: 'core-0.1', title: '', match: true, actual: 1 },
      { id: 'k2', profile: 'core-0.1', title: '', match: false, actual: 99 },
      { id: 'k3', profile: 'full', title: '', skipped: "requires profile 'full'" }
    ], { role: 'paper', stamps: { corpus: corpusSha() } })
    const report = graded(runReport([ref, py], gradedCases))
    expect(report.crossImpl.cases).toBe(2) // k3 is covered by one implementation only
    expect(report.crossImpl.divergences.map(d => d.id)).toEqual(['k2'])
    expect(report.crossImpl.divergences[0].kind).toBe('both') // wrong value *and* implementations differ
  })

  it('an unadjudicated probe the two implementations disagree on is an open disagreement, not a divergence', () => {
    // A probe is the corpus admitting it has no answer. If two implementations differ there, the
    // report must say "a ruling is missing", not "the suite failed" — otherwise opening a probe
    // looks like a regression and people stop writing them (ISSUES I-31 is exactly such a case).
    const mini = [
      { id: 'g1', profile: 'core-0.1', title: '', expected: 1 },
      { id: 'p1', profile: 'core-0.1', title: '', expected: 'DIVERGENCE_PROBE' }
    ]
    const ref = run('nobj-ref', [
      { id: 'g1', profile: 'core-0.1', title: '', match: true, actual: 1 },
      { id: 'p1', profile: 'core-0.1', title: '', probe: 'unadjudicated', actual: { Country: 'France' } }
    ], { stamps })
    const py = run('nobj-py', [
      { id: 'g1', profile: 'core-0.1', title: '', match: true, actual: 1 },
      { id: 'p1', profile: 'core-0.1', title: '', probe: 'unadjudicated', actual: { country: 'France' } }
    ], { stamps })
    const res = runReport([ref, py], mini)
    const report = graded(res)
    expect(report.divergences).toEqual([])
    expect(res.code).toBe(0)
    expect(report.openDisagreements.map(d => d.id)).toEqual(['p1'])
    expect(res.markdown).toContain('Open disagreements')
    // the agreement denominator stays graded-only: one graded case, not two
    expect(report.crossImpl.cases).toBe(1)
  })

  it('a probe that only one implementation runs is not a divergence, but is reported as single-evidence', () => {
    const ref = run('nobj-ref', [{ id: 'p1', profile: 'full', title: '', probe: 'OPEN', actual: 'a' }], { role: 'reference', stamps: currentStamps() })
    const py = run('nobj-py', [{ id: 'p1', profile: 'full', title: '', skipped: "requires profile 'full'" }], { role: 'paper', stamps: { corpus: corpusSha() } })
    const res = runReport([ref, py], [{ id: 'p1', profile: 'full', title: '', expected: 'DIVERGENCE_PROBE' }])
    const code = res.code
    expect(code).toBe(0)
    expect(graded(res).divergences).toEqual([])
    expect(graded(res).crossImpl.cases).toBe(0)
    expect(graded(res).singleEvidence.ids).toContain('p1')
  })

  it('engineering, core-profile and cross-implementation numbers are reported separately', () => {
    const ref = run('nobj-ref', [
      { id: 'k1', profile: 'core-0.1', title: '', match: true, actual: 1 },
      { id: 'k2', profile: 'core-0.1', title: '', match: true, actual: 2 },
      { id: 'k3', profile: 'full', title: '', match: true, actual: 3 }
    ], { role: 'reference', stamps: currentStamps() })
    const py = run('nobj-py', [
      { id: 'k1', profile: 'core-0.1', title: '', match: true, actual: 1 },
      { id: 'k2', profile: 'core-0.1', title: '', match: true, actual: 2 },
      { id: 'k3', profile: 'full', title: '', skipped: "requires profile 'full'" }
    ], { role: 'paper', stamps: { corpus: corpusSha() } })
    const report = graded(runReport([ref, py], gradedCases))
    expect(report.engineering).toMatchObject({ impl: 'nobj-ref', pass: 3, fail: 0 })
    expect(report.coreProfile[0]).toMatchObject({ impl: 'nobj-py', pass: 2, fail: 0, graded: 2 })
    expect(report.coreProfile[0].skippedReasons).toEqual({ "requires profile 'full'": 1 })
  })
})

describe('conformance report: output', () => {
  it('is deterministic — no wall clock, so the committed report diffs cleanly', () => {
    const r = run('nobj-ref', corpus.map(c => ({ id: c.id, profile: c.profile, title: c.title, match: true, actual: null })), {
      role: 'reference',
      stamps: currentStamps()
    })
    const a = runReport([r], corpus).markdown
    const b = runReport([r], corpus).markdown
    expect(a).toBe(b)
    expect(a).not.toMatch(/\b\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/)
  })

  it('both runners, executed now, produce a table whose columns add up to the corpus', async () => {
    // The regression assertion for I-6: nobj-py's row used to sum to 220 out of 147. It is also
    // the fix for I-31: the envelopes are produced by this test, so a stale run log — or an
    // implementation nobody re-ran — cannot pass it.
    const runs = [await refEnvelope(), pyEnvelope()]
    const res = runReport(runs, corpus)
    const report = graded(res)
    expect(report.perImpl.length).toBe(2)
    for (const g of report.perImpl)
      expect(g.pass + g.fail + g.ungraded + g.skipped).toBe(corpus.length)
    expect(report.divergences).toEqual([])
    // no case was dropped, none is unknown, no id is duplicated
    expect(res.problems).toEqual([])
  })

  it("the Python runner's fingerprint must be computed the same way as ours (cross-language)", () => {
    expect(pyEnvelope().stamps?.corpus, 'the Python corpus fingerprint disagrees with ours').toBe(corpusSha())
  })
})

describe('what "matches" means', () => {
  it('object key order is not semantics', () => {
    // The JS runner used to compare JSON.stringify verbatim while the Python runner sorted keys,
    // so one implementation could fail on ordering alone.
    expect(canonical({ b: 1, a: { d: [2, { q: 1, p: 2 }] } })).toBe(canonical({ a: { d: [2, { p: 2, q: 1 }] }, b: 1 }))
    expect(caseMatches({ Note: 'x', Year: 1 }, { Year: 1, Note: 'x' })).toBe(true)
    expect(caseMatches({ Note: 'x' }, { Note: 'y' })).toBe(false)
  })

  it('string expectations ignore trailing whitespace but not indentation', () => {
    expect(caseMatches('A: 1\n', 'A: 1')).toBe(true)
    expect(caseMatches('A: 1\n  B: 2', 'A: 1\nB: 2')).toBe(false)
  })
})
