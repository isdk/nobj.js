// SPDX-License-Identifier: Apache-2.0
/**
 * Tests about the *second* implementation — the one the paper's "implementable from the text
 * alone" claim rests on. It is Python, so the checks shell out to it.
 *
 * Why each check exists:
 *   - the three-state rule (graded / probe / skipped) is stated in two languages; when they
 *     drift, one implementation silently stops asserting a case and the report still reads clean;
 *   - `expected: null` was read as "no expectation" by the Python runner while the JS runner
 *     asserted it — the two implementations were then judging different corpora;
 *   - an option the Python core cannot see used to be accepted and ignored, which scores a case
 *     that implementation never actually read.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { SUITE, isGraded, isProbe, loadCases } from './corpus'
import type { Run } from './report'

const PY_DIR = join(import.meta.dirname!, 'py')

/** Evaluate an expression inside the paper implementation's module. */
function py(expression: string): string {
  return execFileSync('python3', ['-c', `import nobj_core as m; print(eval(${JSON.stringify(expression)}, vars(m)))`], {
    cwd: PY_DIR,
    encoding: 'utf-8'
  }).trim()
}

const pyResults = JSON.parse(readFileSync(join(import.meta.dirname!, 'results-nobj-py.json'), 'utf-8')) as Run
const corpus = loadCases()

describe('the paper implementation grades the same three states we do', () => {
  it('a case with an expectation is graded, including `expected: null`', () => {
    expect(py('is_graded({"expected": None})')).toBe('True')
    expect(py('is_graded({"expected": 0})')).toBe('True')
    expect(py('is_graded({"expected": False})')).toBe('True')
    expect(py('is_graded({})')).toBe('False')
  })

  it('probe and descriptive cases are recorded, never judged', () => {
    expect(py('is_probe({"expected": "DIVERGENCE_PROBE"})')).toBe('True')
    expect(py('is_probe({"probe": True})')).toBe('True')
    expect(py('is_probe({"descriptive": True})')).toBe('True')
    expect(py('is_probe({"expected": "DIVERGENCE_PROBE"}) and is_graded({"expected": "DIVERGENCE_PROBE"})')).toBe('False')
  })

  it('an option value core-0.1 does not implement makes the case not comparable', () => {
    expect(py('unsupported_options({"options": {"emptyValue": "null"}})')).toContain('emptyValue')
    expect(py('unsupported_options({"options": {"profile": "core-0.1"}})')).toBe('[]')
    expect(py("unsupported_options({'options': {'fences': 'off'}})")).toBe('[]')
  })

  it('no graded core case is skipped for an option the corpus itself declares', () => {
    // Insurance for the future: if someone adds a core case carrying, say, emptyValue: 'null',
    // this fails and forces the choice out in the open — extend the profile text, or move the
    // case to `full`, or accept that the paper's implementation cannot pin it.
    const used = new Set<string>()
    for (const c of corpus)
      if (c.profile === 'core-0.1')
        for (const [k, v] of Object.entries(c.options ?? {})) used.add(`${k}: ${JSON.stringify(v)}`)
    const supported = new Set(Object.entries(pyResults.options_supported ?? {}).flatMap(([k, vs]) => (vs as unknown[]).map((v: any) => `${k}: ${JSON.stringify(v)}`)))
    expect([...used].filter(o => !supported.has(o))).toEqual([])
  })
})

describe('the paper implementation covers what the paper claims', () => {
  it('its declared contract is read-only core-0.1, with no options beyond the fixed ones', () => {
    expect(pyResults.impl).toBe('nobj-py')
    expect(pyResults.role).toBe('paper')
    expect(pyResults.suite).toBe(SUITE)
    expect(pyResults.profiles).toEqual(['core-0.1'])
    expect(pyResults.read_only).toBe(true)
  })

  it('every graded core-0.1 case in the corpus is asserted by it, and passes', () => {
    const byId = new Map(pyResults.results.map(r => [r.id, r]))
    const claimed = corpus.filter(c => c.profile === 'core-0.1' && isGraded(c) && !(c.skip_implementations ?? []).includes('nobj-py'))
    expect(claimed.length).toBeGreaterThan(50)
    for (const c of claimed) {
      const r = byId.get(c.id)
      expect(r, `nobj-py reported nothing for ${c.id}`).toBeDefined()
      expect(r!.skipped, `nobj-py skipped graded core case ${c.id}: ${r!.skipped}`).toBeUndefined()
      expect(r!.match, `nobj-py disagrees on ${c.id}: ${JSON.stringify(r!.actual ?? r!.error)}`).toBe(true)
    }
  })

  it('the probes still open in the corpus are not cross-implementation evidence', () => {
    // They are `full` cases, so the paper implementation skips them: their DIVERGENCE_PROBE
    // label records history, not a live disagreement. Stated here so it cannot be forgotten.
    const open = corpus.filter(isProbe)
    for (const c of open) {
      const r = pyResults.results.find(x => x.id === c.id)
      if (c.profile !== 'core-0.1') expect(r?.skipped, `${c.id} is no longer skipped by nobj-py`).toBeTruthy()
    }
    expect(corpus.filter(isProbe).map(c => c.id)).toEqual(['kn-probe-i12-017', 'kn-probe-skip-018', 'em-011'])
  })
})
