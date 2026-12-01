// SPDX-License-Identifier: Apache-2.0
/**
 * I-39: a stamp must say WHICH CODE a dependency was, not which version string it carried.
 *
 * What was measured: the tolerance ladder is stamped `@isdk/json-repair: 0.1.2`, while the tree it
 * actually ran against held two fixes committed on 2026-11-09/10 — the version field had not moved since
 * January, and under a workspace link the stamp reads the linked checkout's own `package.json`. So the
 * number named a January tarball that would not reproduce it. Two gaps, both tested here:
 *
 *   A. identity: a linked dependency contributes `version+commit`, a plain install contributes its
 *      version, and a dependency living in the consumer's own repository adds nothing (that commit is
 *      already on the line);
 *   B. dirtiness: uncommitted code in a linked dependency is a refusal, exactly like uncommitted code
 *      here — the reader that produced the number is that dependency's code.
 *
 * Plus the drift note for runs already on disk: their stamp cannot be retroactively given an identity,
 * so a report must say what differs instead of implying the recorded version is the code used.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type CodeProvenance, codeProvenance, depDrift, staleness, storedStaleness } from './provenance'
import { PKG, depStates, implDeps } from './stamps'

const sh = (cwd: string, args: string[]) =>
  execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf-8' }).trim()

const writePkg = (dir: string, name: string, version: string) =>
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name, version, dependencies: {} }))

let root: string
let pkg: string // the consumer, a git repository of its own
let lib: string // a linked dependency: a separate checkout, therefore separately identifiable
let libCommit: string

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'depident-'))

  pkg = join(root, 'consumer')
  mkdirSync(join(pkg, 'src'), { recursive: true })
  writePkg(pkg, '@t/consumer', '1.0.0')
  writeFileSync(join(pkg, 'src', 'a.ts'), 'export const a = 1\n')
  sh(pkg, ['init', '-q'])
  sh(pkg, ['config', 'user.email', 'test@example.com'])
  sh(pkg, ['config', 'user.name', 'test'])
  sh(pkg, ['add', '-A'])
  sh(pkg, ['commit', '-qm', 'consumer one'])

  lib = join(root, 'lib')
  mkdirSync(join(lib, 'src'), { recursive: true })
  writePkg(lib, '@t/linked', '1.2.3')
  writeFileSync(join(lib, 'src', 'l.ts'), 'export const l = 1\n')
  sh(lib, ['init', '-q'])
  sh(lib, ['config', 'user.email', 'test@example.com'])
  sh(lib, ['config', 'user.name', 'test'])
  sh(lib, ['add', '-A'])
  sh(lib, ['commit', '-qm', 'lib one'])
  libCommit = sh(lib, ['rev-parse', '--short', 'HEAD'])

  // a second workspace dependency, inside the consumer's OWN repository (single-repo monorepo shape)
  const inner = join(pkg, 'packages', 'inner')
  mkdirSync(inner, { recursive: true })
  writePkg(inner, '@t/inner', '0.0.1')
  writeFileSync(join(inner, 'index.ts'), 'export const inner = 1\n')

  // a plain registry install: a real directory under node_modules, not a link
  const plain = join(pkg, 'node_modules', '@t', 'plain')
  mkdirSync(plain, { recursive: true })
  writePkg(plain, '@t/plain', '9.9.9')

  for (const [name, target] of [
    ['linked', lib],
    ['inner', inner],
  ] as const) {
    const link = join(pkg, 'node_modules', '@t', name)
    symlinkSync(target, link, 'dir')
  }

  // the consumer depends on all three, plus one that is not installed at all
  writeFileSync(
    join(pkg, 'package.json'),
    JSON.stringify({
      name: '@t/consumer',
      version: '1.0.0',
      dependencies: { '@t/linked': '*', '@t/inner': '*', '@t/plain': '*', '@t/missing': '*' },
    })
  )
})

afterAll(() => rmSync(root, { recursive: true, force: true }))

describe('A: the dependency line of a stamp identifies code, not a label', () => {
  it('a linked checkout is stamped version+commit', () => {
    expect(implDeps(pkg)['@t/linked']).toBe(`1.2.3+${libCommit}`)
  })

  it('a plain install keeps its version — the tarball is what the version means', () => {
    expect(implDeps(pkg)['@t/plain']).toBe('9.9.9')
  })

  it("a dependency from the consumer's own repository adds no commit: that commit is already on the line", () => {
    expect(implDeps(pkg)['@t/inner']).toBe('0.0.1')
    expect(depStates(pkg).map((d) => d.name)).not.toContain('@t/inner')
  })

  it('a dependency that is not installed is still named, as unknown — silence is worse', () => {
    expect(implDeps(pkg)['@t/missing']).toBe('unknown')
  })

  it('only separately identifiable checkouts become dependency states', () => {
    const states = depStates(pkg)
    expect(states.map((d) => d.name)).toEqual(['@t/linked'])
    expect(states[0].commit).toBe(libCommit)
    expect(states[0].dirtyPaths).toEqual([])
  })

  it('a new commit in the dependency changes the stamp, so a number moves with the code it used', () => {
    writeFileSync(join(lib, 'src', 'l.ts'), 'export const l = 2\n')
    sh(lib, ['commit', '-aqm', 'lib two'])
    const moved = sh(lib, ['rev-parse', '--short', 'HEAD'])
    expect(moved).not.toBe(libCommit)
    expect(implDeps(pkg)['@t/linked']).toBe(`1.2.3+${moved}`)
    writeFileSync(join(lib, 'src', 'l.ts'), 'export const l = 1\n')
    sh(lib, ['commit', '-aqm', 'lib three: back to the first body'])
    const back = sh(lib, ['rev-parse', '--short', 'HEAD'])
    // the file matches the first commit again, and the stamp still does not: the identity is the
    // commit that ran, not a guess from the contents
    expect(back).not.toBe(moved)
    expect(implDeps(pkg)['@t/linked']).toBe(`1.2.3+${back}`)
  })
})

const clean: CodeProvenance = {
  commit: 'abc1234',
  dirtyPaths: [],
  root: '/repo',
  srcSha: 's',
  deps: {},
  corpus: 'c1',
  scorerSha: 'k',
  scorerDirtyPaths: [],
  suite: { commit: 'def5678', dirtyPaths: [], root: '/suite', sha: 'g' },
  depStates: [],
}

describe('B: uncommitted dependency code cannot produce a citable number', () => {
  it('a clean linked dependency is not flagged, so the gate is not noise', () => {
    expect(staleness({ ...clean, depStates: depStates(pkg) }, { corpus: 'c1' })).toEqual([])
  })

  it('uncommitted code in the dependency is refused, and the message names the package', () => {
    writeFileSync(join(lib, 'src', 'l.ts'), 'export const l = 3\n')
    const states = depStates(pkg)
    expect(states[0].dirtyPaths).toEqual(['src/l.ts'])
    const problems = staleness({ ...clean, depStates: states }, { corpus: 'c1' })
    expect(problems.join('\n')).toContain('@t/linked')
    expect(problems.join('\n')).toContain('src/l.ts')
    sh(lib, ['checkout', '--', 'src/l.ts'])
    expect(staleness({ ...clean, depStates: depStates(pkg) }, { corpus: 'c1' })).toEqual([])
  })

  it('an uncommitted test file in the dependency is not a refusal: it runs no code', () => {
    writeFileSync(join(lib, 'src', 'x.test.ts'), 'it("pends")\n')
    mkdirSync(join(lib, 'test'), { recursive: true })
    writeFileSync(join(lib, 'test', 'edge.spec.ts'), 'it("also pends")\n')
    expect(depStates(pkg)[0].dirtyPaths).toEqual([])
    rmSync(join(lib, 'src', 'x.test.ts'), { force: true })
    rmSync(join(lib, 'test'), { recursive: true, force: true })
  })

  it('documentation and editor noise in the dependency are not a refusal either', () => {
    writeFileSync(join(lib, 'README.md'), 'prose about the parser\n')
    mkdirSync(join(lib, '.vscode'), { recursive: true })
    writeFileSync(join(lib, '.vscode', 'settings.json'), '{}\n')
    expect(depStates(pkg)[0].dirtyPaths).toEqual([])
  })

  it('the manifest that says what the package loads IS relevant: a version bump changes the label', () => {
    writePkg(lib, '@t/linked', '1.3.0')
    expect(depStates(pkg)[0].dirtyPaths).toEqual(['package.json'])
    writePkg(lib, '@t/linked', '1.2.3')
    expect(depStates(pkg)[0].dirtyPaths).toEqual([])
  })
})

describe('a run already on disk cannot be given an identity after the fact, so the difference is said', () => {
  it('a recorded version against a different installed dependency is reported, naming both', () => {
    const notes = depDrift({ '@isdk/json-repair': '0.1.2' }, { '@isdk/json-repair': '0.1.3+cd01877' })
    expect(notes).toHaveLength(1)
    expect(notes[0]).toContain('0.1.2')
    expect(notes[0]).toContain('0.1.3')
  })

  it('a recorded stamp that identifies the same code says nothing', () => {
    expect(depDrift({ d: '1.2.3+cd01877' }, { d: '1.2.3+cd01877' })).toEqual([])
    expect(depDrift({ d: '9.9.9' }, { d: '9.9.9' })).toEqual([])
  })

  it('a run with no dependency line at all is left alone: that case is already refused as unprovenanced', () => {
    expect(depDrift(undefined, { d: '1.0.0+abc1234' })).toEqual([])
  })

  it('a recorded run that stored dirty dependency paths is refused, not annotated', () => {
    const stored = {
      commit: 'abc1234',
      dirtyPaths: [],
      srcSha: 's',
      deps: { d: '1.0.0+abc1234' },
      depDirty: { d: ['src/d.ts'] },
      corpus: 'c1',
      scorerSha: 'k',
      scorerDirtyPaths: [],
      suite: { commit: 'def5678', dirtyPaths: [], root: '/suite', sha: 'g' },
    }
    expect(storedStaleness(stored, { corpus: 'c1' }).join('\n')).toContain('src/d.ts')
    expect(storedStaleness({ ...stored, depDirty: {} }, { corpus: 'c1' })).toEqual([])
  })
})

const SIBLING = join(PKG, '..', 'json-repair')
// A published consumer installs the repair library from npm, where there is no checkout to identify.
// These two cases are about the workspace shape, so they only make sense inside it.
const inWorkspace = existsSync(join(SIBLING, 'package.json'))

describe.skipIf(!inWorkspace)(
  'this workspace: the repair dependency is identified, not just labelled',
  () => {
    it('the ladder dependency names a commit that exists in the sibling checkout', () => {
      const deps = implDeps(PKG)
      const value = deps['@isdk/json-repair']
      expect(value).toMatch(/^\d+\.\d+\.\d+\+[0-9a-f]{7,}$/)
      const sha = value.split('+')[1]
      expect(() => execFileSync('git', ['-C', SIBLING, 'cat-file', '-e', `${sha}^{commit}`])).not.toThrow()
    })

    it('and its state is part of what the gate looks at', () => {
      const prov = codeProvenance({ scorer: ['bench', 'conformance'] })
      const json = prov.depStates.find((d) => d.name === '@isdk/json-repair')
      expect(json).toBeDefined()
      const dirty = sh(SIBLING, ['status', '--porcelain']).trim() !== ''
      expect(json!.dirtyPaths.length > 0).toBe(dirty)
      expect(staleness(prov).some((p) => /json-repair/.test(p))).toBe(dirty)
    })
  }
)
