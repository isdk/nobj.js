// SPDX-License-Identifier: Apache-2.0
/**
 * Why run logs (the per-case `results-*.json` envelopes) must never be a test input.
 *
 * I-31, measured: `nobj_core.py` was edited so that every parsed object lost its first key
 * (`A: one` / `B: two` -> `{'B': 'two'}`), and `vitest run conformance` stayed at 204 passed.
 * The suite was judging `conformance/results-nobj-py.json` — a file committed to the repository —
 * not the implementation. The moment the runner was re-executed, 2 tests went red.
 *
 * So: a run log is a screenshot of a judgement. Screenshots belong in the report (which stamps
 * what produced them) or nowhere. Tests re-run the thing they judge.
 */
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'
import { OUT_DIR as SUITE_OUT, PKG_ROOT as SUITE_ROOT, corpusSha, loadRuns, pyEnvelope } from '@isdk/nobj-conformance'
import { OUT_DIR, refEnvelope, writeEnvelope } from './run-ref'

const PKG = join(import.meta.dirname, '..')
const git = (args: string[], cwd = PKG) => execFileSync('git', args, { cwd, encoding: 'utf-8' })

describe('run logs are outputs, not inputs', () => {
  it('no run log is tracked by git', () => {
    const tracked = git(['ls-files', 'conformance']).split('\n').filter(f => /^results-.*\.json$/.test(f))
    expect(tracked).toEqual([])
  })

  it('the run-log directory is git-ignored', () => {
    const rule = git(['check-ignore', '-v', join(PKG, 'conformance/.out/results-nobj-ref.json')])
    expect(rule, 'conformance/.out/ must be ignored: these files are regenerable').toMatch(/\.gitignore/)
  })

  it('the runners write their envelopes into the ignored directory', () => {
    expect(OUT_DIR).toBe(join(PKG, 'conformance', '.out'))
    expect(existsSync(join(PKG, 'conformance', 'results-nobj-ref.json')), 'a run log is back in the repo root').toBe(false)
  })

  it('judging the core-profile implementation means executing it, now', () => {
    // A committed envelope cannot satisfy this: its stamp is frozen at whoever ran it last.
    expect(pyEnvelope().stamps?.corpus, 'the Python envelope must be produced by this test run').toBe(corpusSha())
  })

  it('judging the engineering implementation does not need a file either', async () => {
    const env = await refEnvelope()
    expect(env.stamps?.corpus).toBe(corpusSha())
    expect(env.results.length).toBeGreaterThan(0)
  })
})

describe('the split keeps one set of criteria and one place per run log', () => {
  // Since the corpus lives in `@isdk/nobj-conformance`, two failure modes are new and both are the
  // same old failure wearing different clothes: a local copy of the criteria judging this
  // implementation, or an envelope committed in either repository.
  it('this repository holds no copy of the corpus', () => {
    // A forked corpus would let `conformance.test.ts` judge `src/` against cases the published
    // suite does not contain. The corpus fingerprint catches it only if there is one corpus.
    expect(existsSync(join(PKG, 'conformance', 'cases')), 'a corpus copy reappeared under conformance/').toBe(false)
    expect(existsSync(join(PKG, 'cases')), 'a corpus copy reappeared at the package root').toBe(false)
    expect(existsSync(join(PKG, 'examples')), 'the normative examples moved to the suite package').toBe(false)
    expect(existsSync(join(PKG, 'conformance', 'py')), 'the second implementation moved to the suite package').toBe(false)
  })

  it('the criteria package is a separate checkout, not a vendored copy', () => {
    expect(SUITE_ROOT).not.toBe(PKG)
    // not `startsWith`: `…/packages/nobj-conformance` is a string prefix of `…/packages/nobj`.
    // A path containment check has to be relative, or the gate passes on the wrong layout.
    expect(relative(PKG, SUITE_ROOT), 'the suite must not live inside this package').toMatch(/^\.\.(\/|$)/)
    expect(existsSync(join(SUITE_ROOT, 'cases')), `no corpus under ${SUITE_ROOT}`).toBe(true)
  })

  it('each repository ignores its own run-log directory', () => {
    const here = git(['check-ignore', '-v', join(PKG, 'conformance/.out/results-nobj-ref.json')])
    expect(here, 'conformance/.out/ must be ignored: these files are regenerable').toMatch(/\.gitignore/)
    if (!existsSync(join(SUITE_ROOT, '.git'))) return // installed from npm: no repository to police
    const there = git(['check-ignore', '-v', join(SUITE_ROOT, '.out/results-nobj-py.json')], SUITE_ROOT)
    expect(there, '@isdk/nobj-conformance/.out/ must be ignored too').toMatch(/\.gitignore/)
    const tracked = git(['ls-files'], SUITE_ROOT).split('\n').filter(f => /^results-.*\.json$/.test(f) || /^\.out\//.test(f))
    expect(tracked, 'the suite package must not commit run logs either').toEqual([])
  })

  it('run logs of both implementations land in two ignored places, and the report reads both', () => {
    expect(OUT_DIR).toBe(join(PKG, 'conformance', '.out'))
    expect(SUITE_OUT, 'the suite writes its envelope into its own package').not.toBe(OUT_DIR)
    expect(SUITE_OUT).toBe(join(SUITE_ROOT, '.out'))
  })

  it('merging the two run directories never judges one implementation twice', async () => {
    // Measured after the split: a pre-split `results-nobj-py.json` was still sitting in this
    // repository's run directory while the suite wrote a fresh one into its own. Every per-row check
    // still passed and the report printed `nobj-py` twice. `DUPIMPL` refuses that now; this pins that
    // the merged set the engineering report actually reads is unique.
    writeEnvelope(await refEnvelope())
    pyEnvelope() // the suite's runner writes into the suite package's own run directory
    const runs = loadRuns([OUT_DIR, SUITE_OUT])
    const impls = runs.map(r => r.impl)
    expect(new Set(impls).size, `duplicate run logs: ${impls.join(', ')}`).toBe(impls.length)
    expect(impls).toContain('nobj-ref')
    expect(impls).toContain('nobj-py')
  })
})
