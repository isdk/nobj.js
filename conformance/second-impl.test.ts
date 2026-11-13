// SPDX-License-Identifier: Apache-2.0
/**
 * Tests about the *second* implementation — a parser written from the profile text alone, never
 * from the JavaScript source. Its value is engineering, not paper evidence: it is what catches a
 * spec we have over-fitted to one implementation (D9 is one it found).
 *
 * Why each check exists:
 *   - the three-state rule (graded / probe / skipped) is stated in two languages; when they
 *     drift, one implementation silently stops asserting a case and the report still reads clean;
 *   - `expected: null` was read as "no expectation" by the Python runner while the JS runner
 *     asserted it — the two implementations were then judging different corpora;
 *   - an option the Python core cannot see used to be accepted and ignored, which scores a case
 *     that implementation never actually read;
 *   - everything below judges an envelope produced by executing the runner *now*: reading the
 *     committed run log let a broken `nobj_core.py` pass 204 tests (I-31).
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SUITE, isGraded, isProbe, loadCases } from './corpus'
import { pyEnvelope, pyEval as py } from './run-py'

const pyResults = pyEnvelope()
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

  // Probes are allowed but must be declared. The three this suite used to carry (I-12 JSON-first,
  // declared `$source`, the bullet-prefixed label line) were adjudicated in 2026-11; I-32 opened a
  // new one, found by the tolerance ladder rather than by the suite. Listing each open probe with
  // the ledger entry it waits on means a probe cannot quietly become permanent, and cannot be
  // opened without a written question.
  const OPEN_PROBES: Record<string, string> = {
    'kn-probe-i32-021': 'I-32'
  }

  it('every open probe is declared here, and names a ledger entry that exists', () => {
    const open = corpus.filter(isProbe)
    expect(open.map(c => c.id).sort()).toEqual(Object.keys(OPEN_PROBES).sort())
    const ledger = readFileSync(new URL('./ISSUES.md', import.meta.url), 'utf8')
    for (const c of open) {
      const waits = OPEN_PROBES[c.id]
      expect(c.ruling ?? '', `${c.id} has no ruling text`).toContain(waits)
      expect(ledger, `${c.id} points at ${waits}, which is not in the ledger`).toContain(waits)
    }
  })
})
