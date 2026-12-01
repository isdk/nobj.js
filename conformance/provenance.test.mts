// SPDX-License-Identifier: Apache-2.0
/**
 * Provenance: does a result say which code produced it?
 *
 * The behaviour under test is the gate, not the formatting: a dirty tree must be reported as dirty
 * (so nothing can quote it), and a clean tree must not be flagged (so the gate does not train people
 * to pass `--allow-dirty`).
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { corpusSha } from '@isdk/nobj-conformance'
import { PKG } from './stamps'
import {
  type CodeProvenance,
  codeProvenance,
  collectGate,
  isDirty,
  porcelainPaths,
  repoState,
  staleness,
  suiteRoot,
  suiteState,
} from './provenance'

let dir: string
const sh = (args: string[]) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf-8' }).trim()

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'prov-'))
  sh(['init', '-q'])
  sh(['config', 'user.email', 'test@example.com'])
  sh(['config', 'user.name', 'test'])
  for (const d of ['src', 'docs']) mkdirSync(join(dir, d), { recursive: true })
  writeFileSync(join(dir, 'src', 'a.ts'), 'export const a = 1\n')
  writeFileSync(join(dir, 'docs', 'd.md'), 'x\n')
  sh(['add', '-A'])
  sh(['commit', '-qm', 'one'])
})
afterAll(() => rmSync(dir, { recursive: true, force: true }))

describe('the state of a repository is read from git, not from memory', () => {
  it('a committed tree is clean, and says which commit it is', () => {
    const s = repoState(dir, ['src'])
    expect(s.dirtyPaths).toEqual([])
    expect(s.commit).toMatch(/^[0-9a-f]{7,40}$/)
    expect(isDirty(s)).toBe(false)
  })

  it('a modified tracked file is dirty, and names the path', () => {
    writeFileSync(join(dir, 'src', 'a.ts'), 'export const a = 2\n')
    expect(repoState(dir, ['src']).dirtyPaths).toEqual(['src/a.ts'])
    sh(['checkout', '--', 'src/a.ts'])
  })

  it('an untracked new file counts too — new code is still uncommitted code', () => {
    writeFileSync(join(dir, 'src', 'b.ts'), 'export const b = 1\n')
    expect(repoState(dir, ['src']).dirtyPaths).toEqual(['src/b.ts'])
    sh(['clean', '-fd', 'src'])
  })

  it('a path outside the watch list does not make an implementation run dirty', () => {
    writeFileSync(join(dir, 'docs', 'd.md'), 'prose only\n')
    expect(repoState(dir, ['src']).dirtyPaths).toEqual([])
    expect(repoState(dir, ['docs']).dirtyPaths).toEqual(['docs/d.md'])
  })

  it('the porcelain field is parsed, not counted by column: both paddings and renames', () => {
    expect(porcelainPaths(' M src/a.ts')).toEqual(['src/a.ts'])
    expect(porcelainPaths('M  src/a.ts')).toEqual(['src/a.ts'])
    expect(porcelainPaths('?? src/new.ts')).toEqual(['src/new.ts'])
    expect(porcelainPaths('R  src/old.ts -> src/new.ts')).toEqual(['src/new.ts'])
    expect(porcelainPaths('D  src/gone.ts')).toEqual(['src/gone.ts'])
    expect(porcelainPaths('')).toEqual([])
  })

  it('a tree that is not a repository has no commit, and is not citable', () => {
    const plain = mkdtempSync(join(tmpdir(), 'prov-nogit-'))
    const s = repoState(plain, ['src'])
    expect(s.commit).toBeNull()
    expect(
      staleness({
        ...s,
        srcSha: 'x',
        deps: {},
        depStates: [],
        corpus: 'y',
        scorerSha: 'z',
        suite: { ...s, sha: 'z' },
      }).join('\n')
    ).toContain('不是 git 仓库')
    rmSync(plain, { recursive: true, force: true })
  })
})

const clean = {
  commit: 'abc1234',
  dirtyPaths: [],
  root: '/repo',
  srcSha: 's',
  deps: {},
  depStates: [],
  corpus: 'c1',
  scorerSha: 'k',
  scorerDirtyPaths: [],
  suite: { commit: 'def5678', dirtyPaths: [], root: '/suite', sha: 'g' },
}

describe('the gate: what makes a number uncitable', () => {
  it('a clean, committed pair of repositories is citable', () => {
    expect(staleness(clean, { corpus: 'c1' })).toEqual([])
  })

  it('uncommitted implementation code is refused, and says so in the message', () => {
    const problems = staleness({ ...clean, dirtyPaths: ['src/parser.ts', 'src/other.ts'] }, { corpus: 'c1' })
    expect(problems.length).toBe(1)
    expect(problems[0]).toContain('未提交的实现不能产出可引用结果')
    expect(problems[0]).toContain('src/parser.ts')
  })

  it('the criteria package being dirty is refused too — the judge must be pinned as well', () => {
    const problems = staleness(
      { ...clean, suite: { ...clean.suite, dirtyPaths: ['cases/10-core-profile.json'] } },
      { corpus: 'c1' }
    )
    expect(problems.join('\n')).toContain('未提交')
  })

  it('numbers measured against an older corpus are refused, naming both fingerprints', () => {
    const problems = staleness(clean, { corpus: 'c2' })
    expect(problems.join('\n')).toContain('判据已变')
    expect(problems.join('\n')).toContain('c1')
    expect(problems.join('\n')).toContain('c2')
  })

  it('an older commit is NOT a refusal: committed numbers age, they do not become lies', () => {
    expect(staleness({ ...clean, commit: 'aaa1111' }, { corpus: 'c1' })).toEqual([])
  })

  it('uncommitted judging code is refused too — a number from an uncheckable judge has no source', () => {
    const problems = staleness(
      { ...clean, scorerDirtyPaths: ['bench/tolerance/score.mts'] },
      { corpus: 'c1' }
    )
    expect(problems.join(' ')).toContain('评分代码')
    expect(problems.join(' ')).toContain('bench/tolerance/score.mts')
  })

  it('the implementation being clean does not excuse a dirty scorer, or the reverse', () => {
    expect(
      staleness({ ...clean, dirtyPaths: ['src/a.ts'], scorerDirtyPaths: ['bench/x.mts'] }, { corpus: 'c1' })
        .length
    ).toBe(2)
  })
})

describe('the collector gate: refuse to spend a run on uncitable numbers', () => {
  const provOf = (over: Partial<CodeProvenance> = {}) =>
    ({ ...clean, root: '/repo', suite: { ...clean.suite, root: '/suite' }, ...over }) as CodeProvenance
  const spy = () => {
    const calls: string[] = []
    const orig = console.error
    console.error = (...a: unknown[]) => calls.push(a.join(' '))
    return { calls, restore: () => (console.error = orig) }
  }

  it('a committed tree collects', () => {
    const s = spy()
    try {
      expect(collectGate({ scorer: ['bench'], provenance: provOf() })).toBe(0)
      expect(s.calls).toEqual([])
    } finally {
      s.restore()
    }
  })

  it('a dirty tree refuses, and says what to do about it', () => {
    const s = spy()
    try {
      expect(collectGate({ scorer: ['bench'], provenance: provOf({ dirtyPaths: ['src/x.ts'] }) })).toBe(1)
      expect(s.calls.join('\n')).toContain('refusing to collect')
      expect(s.calls.join('\n')).toContain('src/x.ts')
    } finally {
      s.restore()
    }
  })

  it('--allow-dirty=dev proceeds, but labels the run exploratory on the way out', () => {
    const s = spy()
    try {
      expect(
        collectGate({
          scorer: ['bench'],
          argv: ['--allow-dirty=dev'],
          provenance: provOf({ dirtyPaths: ['src/x.ts'] }),
        })
      ).toBe(0)
      expect(s.calls.join('\n')).toContain('EXPLORATORY')
      expect(s.calls.join('\n')).toContain('不得写进论文')
    } finally {
      s.restore()
    }
  })
})

describe('the real workspace', () => {
  it('reports exactly what git says about this package', () => {
    const p = codeProvenance({ scorer: ['bench/tolerance'] })
    const watched = ['src', 'package.json', 'pnpm-lock.yaml']
    const gitSays = execFileSync('git', ['-C', PKG, 'status', '--porcelain', '--', ...watched], {
      encoding: 'utf-8',
    }).trim()
    expect(isDirty(p)).toBe(gitSays !== '')
    // the gate is auditable: it names the same paths git names, not a verdict out of nowhere
    expect(p.dirtyPaths).toEqual(porcelainPaths(gitSays))
    expect(p.commit).toMatch(/^[0-9a-f]{7,40}$/)
    expect(p.corpus).toBe(corpusSha())
    // I-39: a workspace dependency is a checkout, so the stamp says WHICH COMMIT was read
    expect(p.deps['@isdk/json-repair']).toMatch(/^\d+\.\d+\.\d+\+[0-9a-f]{7,}$/)
  })

  it('fingerprints are stable, and the judging code is among them', () => {
    const a = codeProvenance({ scorer: ['bench/tolerance'] })
    const b = codeProvenance({ scorer: ['bench/tolerance'] })
    expect(a.srcSha).toBe(b.srcSha)
    expect(a.scorerSha).toBe(b.scorerSha)
    expect(a.suite.sha).toMatch(/^[0-9a-f]{64}$/)
    // changing a scorer file must move the scorer fingerprint: the report is code too
    const f = join(PKG, 'bench', 'tolerance', 'tmp-probe.mts')
    writeFileSync(f, 'export const x = 1\n')
    const c = codeProvenance({ scorer: ['bench/tolerance'] })
    rmSync(f, { force: true })
    expect(c.scorerSha).not.toBe(a.scorerSha)
  })

  it('the criteria package is found as a sibling checkout, with its own commit', () => {
    const s = suiteState()
    expect(suiteRoot()).toBe(join(PKG, '..', 'nobj-conformance'))
    expect(s.commit).toMatch(/^[0-9a-f]{7,40}$/)
    expect(s.sha).toMatch(/^[0-9a-f]{64}$/)
  })

  it('the rule is stated where a reader will hit it, not only in a doc somewhere', () => {
    const src = readFileSync(join(PKG, 'conformance', 'provenance.ts'), 'utf-8')
    expect(src).toContain('uncommitted implementation code cannot produce citable')
  })
})
