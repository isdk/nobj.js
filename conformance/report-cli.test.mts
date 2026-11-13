// SPDX-License-Identifier: Apache-2.0
/**
 * Who is allowed to write `conformance/REPORT.md`.
 *
 * This is the publication gate: the committed report is the artifact quoted elsewhere, so it may not
 * come from code that no longer exists as a commit. The suite computes `citable` from the run stamps;
 * refusing to persist it is this repository's job.
 *
 * The runs are injected rather than read from `.out/`: another test file writes those run logs
 * concurrently, and a test whose result depends on which file landed first is not a test. What is
 * under test here is the decision, not the pipeline.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { SUITE, type Run, corpusSha, loadCases } from '@isdk/nobj-conformance'
import type { SerialisableProvenance } from './provenance.ts'
import { HERE, LOCAL_OUT, main, publish } from './report-cli.ts'

const report = (citable: string[]) => ({ citable }) as never
const made: string[] = []
/** Every test gets its own directory: a report written by one test must not satisfy another's
 *  assertion about the committed path being absent. */
const tmp = () => {
  const d = mkdtempSync(join(tmpdir(), 'report-cli-'))
  made.push(d)
  return d
}
afterAll(() => made.forEach((d) => rmSync(d, { recursive: true, force: true })))

/** A complete, integrity-clean envelope: every case reported, none graded. */
const envelope = (): Run => ({
  impl: 'fake-core',
  role: 'core',
  suite: SUITE,
  via: 'in-process',
  stamps: { corpus: corpusSha() },
  results: loadCases().map((c) => ({ id: c.id, skipped: 'this stand-in implements no profile' })),
})

const prov = (over: Partial<SerialisableProvenance> = {}): SerialisableProvenance => ({
  commit: 'aaa1111',
  dirtyPaths: [],
  srcSha: 's'.repeat(64),
  deps: { '@isdk/json-repair': '0.1.2' },
  corpus: corpusSha(),
  scorerSha: 'k'.repeat(64),
  scorerDirtyPaths: [],
  suite: { commit: 'bbb2222', dirtyPaths: [], sha: 'g'.repeat(64) },
  ...over,
})

const quiet = (env: Parameters<typeof main>[0]) => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {})
  const err = vi.spyOn(console, 'error').mockImplementation(() => {})
  try {
    return { code: main(env), out: log.mock.calls.flat().join('\n'), err: err.mock.calls.flat().join('\n') }
  } finally {
    log.mockRestore()
    err.mockRestore()
  }
}

describe('publish() decides the path, not the caller', () => {
  it('clean stamps: REPORT.md and REPORT.json land where readers look', () => {
    const dir = tmp()
    const r = publish(report([]), '# clean\n', '{"a":1}', {
      allowDirty: false,
      committedDir: dir,
      outDir: dir,
    })
    expect(r.refused).toBeNull()
    expect(r.written.map((p) => p.replace(`${dir}/`, ''))).toEqual(['REPORT.md', 'REPORT.json'])
    expect(readFileSync(join(dir, 'REPORT.md'), 'utf8')).toBe('# clean\n')
  })

  it('uncitable stamps: nothing lands on the committed path', () => {
    const dir = tmp()
    const r = publish(
      report(['the implementation had 1 uncommitted change(s) at run time (src/x.ts)']),
      '# dirty\n',
      '{}',
      {
        allowDirty: false,
        committedDir: dir,
        outDir: dir,
      }
    )
    expect(r.written).toEqual([])
    expect(r.refused).toContain('uncommitted')
    expect(existsSync(join(dir, 'REPORT.md'))).toBe(false)
  })

  it('--allow-dirty=dev keeps the numbers for digging, off the committed path, and still refuses', () => {
    const scratch = tmp()
    const r = publish(report(['the implementation had 2 uncommitted change(s)']), '# scratch\n', '{}', {
      allowDirty: true,
      committedDir: scratch,
      outDir: join(scratch, '.out'),
    })
    expect(r.refused).toContain('uncommitted')
    expect(r.written.map((p) => p.replace(`${scratch}/`, ''))).toEqual([
      '.out/REPORT-dirty.md',
      '.out/REPORT-dirty.json',
    ])
    expect(existsSync(join(scratch, 'REPORT.md'))).toBe(false)
  })
})

describe('the pipeline refuses to publish what cannot be cited', () => {
  const fresh = { runs: [envelope()] }

  it('committed implementation and committed judge: the report is written, and says who produced it', () => {
    const dir = tmp()
    const { code, out } = quiet({ ...fresh, provenance: prov(), committedDir: dir, outDir: dir })
    expect(code, out).toBe(0)
    const md = readFileSync(join(dir, 'REPORT.md'), 'utf8')
    expect(md).toContain('Produced from')
    expect(md).toContain('commit `aaa1111`')
    expect(md).toContain('commit `bbb2222`')
    expect(md).not.toContain('NOT CITABLE')
    expect(JSON.parse(readFileSync(join(dir, 'REPORT.json'), 'utf8')).citable).toEqual([])
  })

  it('an uncommitted implementation scores itself, but produces no committed report', () => {
    const dir = tmp()
    const { code, err } = quiet({
      ...fresh,
      provenance: prov({ dirtyPaths: ['src/nobj-parse.ts'] }),
      committedDir: dir,
      outDir: dir,
    })
    expect(code).toBe(1)
    expect(err).toContain('REFUSED (not citable)')
    expect(err).toContain('src/nobj-parse.ts')
    expect(existsSync(join(dir, 'REPORT.md'))).toBe(false)
    expect(existsSync(join(dir, '.out', 'REPORT-dirty.md'))).toBe(false)
  })

  it('an uncommitted judge is refused too — the criteria package is code as well', () => {
    const dir = tmp()
    const { code, err } = quiet({
      ...fresh,
      provenance: prov({
        suite: { commit: 'bbb2222', dirtyPaths: ['cases/10-core-profile.json'], sha: 'g'.repeat(64) },
      }),
      committedDir: dir,
      outDir: dir,
    })
    expect(code).toBe(1)
    expect(err).toContain('criteria package')
    expect(existsSync(join(dir, 'REPORT.md'))).toBe(false)
  })

  it('--allow-dirty=dev writes an exploratory artifact and still exits 1', () => {
    const scratch = tmp()
    const { code, err } = quiet({
      ...fresh,
      argv: ['--allow-dirty=dev'],
      provenance: prov({ dirtyPaths: ['src/nobj-parse.ts'] }),
      committedDir: scratch,
      outDir: join(scratch, '.out'),
    })
    expect(code).toBe(1)
    expect(err).toContain('--allow-dirty=dev')
    expect(existsSync(join(scratch, '.out', 'REPORT-dirty.md'))).toBe(true)
    expect(existsSync(join(scratch, 'REPORT.md'))).toBe(false)
  })

  it('an exploratory artifact can never be committed by accident', () => {
    const check = (p: string) => {
      try {
        execFileSync('git', ['-C', HERE, 'check-ignore', '-v', p], { stdio: 'pipe' })
        return true
      } catch {
        return false
      }
    }
    expect(check(join(LOCAL_OUT, 'REPORT-dirty.md'))).toBe(true)
    expect(check(join(LOCAL_OUT, 'REPORT-dirty.json'))).toBe(true)
  })

  it('the committed report in this repository makes no uncitable claim', () => {
    const md = readFileSync(join(HERE, 'REPORT.md'), 'utf8')
    expect(md).not.toContain('NOT CITABLE')
    const json = JSON.parse(readFileSync(join(HERE, 'REPORT.json'), 'utf8'))
    expect(json.citable).toEqual([])
    // and it names the code behind it: both commits, both fingerprints
    expect(json.stamps.commit).toMatch(/^[0-9a-f]{7,40}$/)
    expect(json.stamps.dirtyPaths).toEqual([])
    expect(json.stamps.generator.commit).toMatch(/^[0-9a-f]{7,40}$/)
    expect(json.stamps.generator.sha).toMatch(/^[0-9a-f]{64}$/)
  })
})
