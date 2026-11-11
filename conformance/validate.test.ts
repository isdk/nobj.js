// SPDX-License-Identifier: Apache-2.0
/**
 * Corpus validation. Rules live here because a corpus case that is *shaped* wrong does not fail:
 * an option name with a typo is simply not read, a case with no `expected` is not graded,
 * `expectedDiagnostics` on a core case can never fire. Every one of those silently narrows what
 * the suite actually asserts — exactly the failure mode I-27/I-28 are about.
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { SUITE_ID, SUITE_VERSION, loadCases, validateCorpus } from './corpus'

const tmp: string[] = []
function corpusDir(cases: any[], header: Record<string, unknown> = {}): string {
  const dir = mkdtempSync(join(tmpdir(), 'nobj-cases-'))
  tmp.push(dir)
  writeFileSync(join(dir, '00-test.json'), JSON.stringify({ suite: SUITE_ID, version: SUITE_VERSION, ...header, cases }))
  return dir
}
afterAll(() => tmp.forEach(d => rmSync(d, { recursive: true, force: true })))

const good = {
  id: 'x-001',
  profile: 'core-0.1',
  title: 'a case',
  source: 'conformance/ISSUES.md I-0',
  schema: { type: 'object' },
  input: 'A: 1',
  expected: 'A: 1'
}

describe('the corpus itself is a checked artifact', () => {
  it('the committed corpus passes every rule', () => {
    expect(validateCorpus()).toEqual([])
    expect(loadCases().length).toBeGreaterThan(100)
  })

  it('an option name the parser does not have is refused, not ignored', () => {
    const dir = corpusDir([{ ...good, options: { keyNamez: 'normalized' } }])
    expect(validateCorpus(dir).join('\n')).toContain('keyNamez')
  })

  it('an option value outside the declared domain is refused', () => {
    const dir = corpusDir([{ ...good, options: { emptyValue: 'nul' } }])
    expect(validateCorpus(dir).join('\n')).toContain('emptyValue')
  })

  it('a case option may not contradict the case profile', () => {
    const dir = corpusDir([{ ...good, options: { profile: 'full' } }])
    expect(validateCorpus(dir).join('\n')).toContain('profile')
  })

  it('a case must either carry an expectation or be an adjudicated probe', () => {
    const noExpected = { ...good }
    delete (noExpected as any).expected
    const dir = corpusDir([noExpected])
    expect(validateCorpus(dir).join('\n')).toContain('x-001')
  })

  it('a probe must say what is undecided', () => {
    const dir = corpusDir([{ ...good, expected: 'DIVERGENCE_PROBE' }])
    expect(validateCorpus(dir).join('\n')).toContain('ruling')
  })

  it('ids must be unique across files, and shaped like ids', () => {
    expect(validateCorpus(corpusDir([good, { ...good }])).join('\n')).toContain('duplicate')
    expect(validateCorpus(corpusDir([{ ...good, id: 'X_001' }])).join('\n')).toContain('X_001')
  })

  it('contract-layer assertions belong to `full` only', () => {
    const dir = corpusDir([{ ...good, expectedDiagnostics: [] }])
    expect(validateCorpus(dir).join('\n')).toContain('expectedDiagnostics')
  })

  it('a case states its provenance', () => {
    const noSource = { ...good }
    delete (noSource as any).source
    expect(validateCorpus(corpusDir([noSource])).join('\n')).toContain('source')
  })

  it('a stale or mismatched file header is refused', () => {
    expect(validateCorpus(corpusDir([good], { version: '0.0.9' })).join('\n')).toContain('0.0.9')
    expect(validateCorpus(corpusDir([good], { suite: 'nobj-other' })).join('\n')).toContain('nobj-other')
  })

  it('skip_implementations may only name implementations that exist', () => {
    const dir = corpusDir([{ ...good, skip_implementations: ['nobj-pythenator'] }])
    expect(validateCorpus(dir).join('\n')).toContain('nobj-pythenator')
  })

  it('a parse case has input; a render case has value', () => {
    const dir = corpusDir([{ ...good, kind: 'render', expected: { A: 1 } }])
    expect(validateCorpus(dir).join('\n')).toContain('value')
  })
})
