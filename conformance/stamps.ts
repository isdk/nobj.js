// SPDX-License-Identifier: Apache-2.0
/**
 * Stamping the implementation under test — and the code it leans on.
 *
 * The suite (`@isdk/nobj-conformance`) fingerprints the corpus and nothing else: it must not know
 * where the reference implementation lives, and this package must not depend on it in the direction
 * of "the suite knows my source tree". So the corpus fingerprint comes from the suite, and the
 * source/dependency fingerprints are produced here, next to the source they describe.
 *
 * The repository-state helpers live here rather than in `provenance.ts` because reading a dependency
 * repository is the same operation as reading this one, and duplicating the porcelain parser is how
 * `src/a.ts` once became `rc/a.ts` in a report.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, realpathSync } from 'node:fs'
import { join } from 'node:path'
import { corpusSha, fingerprint, hashedFiles } from '@isdk/nobj-conformance'

// `__dirname` and not `import.meta.dirname`: `@isdk/nobj` has no `type: module`, so tsx loads these
// files as CommonJS, where `import.meta.dirname` is undefined. The suite package's CJS build has the
// same constraint (that is why it ships a CJS entry at all).
const HERE = typeof __dirname !== 'undefined' ? __dirname : import.meta.dirname!

export const PKG = join(HERE, '..')

/** Fingerprint of `src/` — what the reference implementation actually was when the run happened. */
export function srcSha(root = join(PKG, 'src')): string {
  return fingerprint(hashedFiles(root))
}

export type RepoState = {
  /** short HEAD, or null when the tree is not a git repository at all */
  commit: string | null
  /** changed or untracked paths under the watched paths — empty means the state is reproducible */
  dirtyPaths: string[]
  /** where this state was read from, so a message can say which repository is dirty */
  root: string
}

const git = (root: string, args: string[]): string | null => {
  try {
    return execFileSync('git', ['-C', root, ...args], { encoding: 'utf-8' }).trim()
  } catch {
    return null
  }
}

/**
 * `git status --porcelain` is field-based, not column-based: the status field is `XY`, but git
 * collapses the padding differently for staged, unstaged and untracked entries, and a rename
 * carries `old -> new`. Reading a fixed column index once turned `src/a.ts` into `rc/a.ts`, so the
 * parser reads the field: strip the status characters, then keep the new name of a rename.
 */
export function porcelainPaths(out: string): string[] {
  return out
    .split('\n')
    .map((l) =>
      l
        .replace(/^[ !?MTRCDAU_x\u2713]+ +/, '')
        .split(' -> ')
        .pop()!
    )
    .map((l) => l.trim())
    .filter(Boolean)
}

/** git state of `root`, restricted to `watch` (default: everything). */
export function repoState(root: string, watch: string[] = []): RepoState {
  const head = git(root, ['rev-parse', '--short', 'HEAD'])
  if (head === null) return { commit: null, dirtyPaths: [], root }
  const out = git(root, ['status', '--porcelain', ...(watch.length ? ['--', ...watch] : [])]) ?? ''
  const dirtyPaths = porcelainPaths(out)
    // A test spec is not code that runs: an uncommitted `*.test.mts` does not change what the next
    // measurement produces. Everything else counts, including untracked new files.
    .filter((l) => !/\.test\.(m?ts|py)$/.test(l))
  return { commit: head, dirtyPaths, root }
}

export const isDirty = (s: RepoState): boolean => s.dirtyPaths.length > 0

/** A dependency that lives in a checkout of its own — separately committable, therefore separately dirty. */
export type DepState = RepoState & { name: string }

/**
 * Which uncommitted paths of a dependency can reach a number: the code it loads and the manifest that
 * says what it loads. Prose, notes and editor settings cannot, and a gate that cries over them is a gate
 * people route around with `--allow-dirty`. Uncommitted *specs* are excluded here for the same reason
 * `repoState` excludes them at the top level: a spec runs no code.
 */
const depRelevant = (p: string): boolean => /^(src|dist|py)\//.test(p) || /(^|\/)package\.json$/.test(p)

type DepEntry = { name: string; version: string; state: DepState | null }

/** Where an installed dependency's code really is: a workspace link resolves outside `node_modules`. */
function depDir(root: string, name: string): string | null {
  try {
    return realpathSync(join(root, 'node_modules', name))
  } catch {
    return null
  }
}

/**
 * Every runtime dependency, identified as far as the install allows.
 *
 * The distinction is not decoration (I-22 was a fix inside `@isdk/json-repair` that overturned a
 * published measurement, and I-39 found that this function's version string did not identify the code
 * the ladder ran against): a **linked workspace checkout** is a separate repository, so its commit is
 * what was read, and it can be dirty; a **published tarball under `node_modules`** is named by its
 * version, and there is no repository to fingerprint; a dependency inside the consumer's own repository
 * is named by that repository's commit, which is already on the stamp line.
 */
function depEntries(root = PKG): DepEntry[] {
  let names: string[] = []
  try {
    names = Object.keys(JSON.parse(readFileSync(join(root, 'package.json'), 'utf-8')).dependencies ?? {})
  } catch {
    return [] // no package.json: nothing to stamp
  }
  const here = git(root, ['rev-parse', '--show-toplevel'])
  return names.map((name) => {
    const dir = depDir(root, name)
    if (!dir) return { name, version: 'unknown', state: null }
    let version = 'unknown'
    try {
      version = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf-8')).version ?? 'unknown'
    } catch {
      /* an installed package without a readable package.json: version unknown, code still identifiable */
    }
    if (dir.startsWith(join(root, 'node_modules'))) return { name, version, state: null }
    const top = git(dir, ['rev-parse', '--show-toplevel'])
    if (!top || (here && top === here)) return { name, version, state: null }
    const state = repoState(top)
    return { name, version, state: { name, ...state, dirtyPaths: state.dirtyPaths.filter(depRelevant) } }
  })
}

/**
 * The dependency line of a stamp: `1.2.3+cd01877` when the dependency is a checkout of its own,
 * `1.2.3` when it is an installed release, `unknown` when it is not installed at all. Silence is worse
 * than `unknown`: a missing dependency would otherwise look like a clean stamp.
 */
export function implDeps(root = PKG): Record<string, string> {
  return Object.fromEntries(
    depEntries(root).map((e) => [e.name, e.state?.commit ? `${e.version}+${e.state.commit}` : e.version])
  )
}

/** The dependency repositories a number can be blamed on: dirty here is dirty in the result. */
export function depStates(root = PKG): DepState[] {
  return depEntries(root).flatMap((e) => (e.state ? [e.state] : []))
}

export function currentStamps(): { corpus: string; src: string } {
  return { corpus: corpusSha(), src: srcSha() }
}
