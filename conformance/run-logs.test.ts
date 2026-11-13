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
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { corpusSha } from './corpus'
import { OUT_DIR, refEnvelope } from './run-ref'
import { pyEnvelope } from './run-py'

const PKG = join(import.meta.dirname, '..')
const git = (args: string[]) => execFileSync('git', args, { cwd: PKG, encoding: 'utf-8' })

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

  it('judging the paper implementation means executing it, now', () => {
    // A committed envelope cannot satisfy this: its stamp is frozen at whoever ran it last.
    expect(pyEnvelope().stamps?.corpus, 'the Python envelope must be produced by this test run').toBe(corpusSha())
  })

  it('judging the engineering implementation does not need a file either', async () => {
    const env = await refEnvelope()
    expect(env.stamps?.corpus).toBe(corpusSha())
    expect(env.results.length).toBeGreaterThan(0)
  })
})
