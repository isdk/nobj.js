// SPDX-License-Identifier: Apache-2.0
/**
 * What a number was produced from.
 *
 * A result is only evidence if the reader can tell which code produced it. Two failures were
 * measured here: a dependency fix (`@isdk/json-repair`, the I-22 line) that silently overturned a
 * published measurement, and `bench/tolerance/report.mts` stamping `git rev-parse HEAD` at *report*
 * time — so a report generated from a dirty or re-checked-out tree claimed the commit it was
 * rendered under, not the one it was measured against.
 *
 * The rule this module enforces: **uncommitted implementation code cannot produce citable
 * results.** Collectors stamp state at collection time; report generators refuse `dirty`.
 */
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, relative } from 'node:path'
import { corpusSha, fingerprint, hashedFiles } from '@isdk/nobj-conformance'
import { PKG, implDeps, srcSha } from './stamps'

export type RepoState = {
  /** short HEAD, or null when the tree is not a git repository at all */
  commit: string | null
  /** changed or untracked paths under the watched paths — empty means the state is reproducible */
  dirtyPaths: string[]
  /** where this state was read from, so a message can say which repository is dirty */
  root: string
}

/** The same state, with the local paths dropped: this is what a run log stores. */
export type SerialisableProvenance = {
  commit: string | null
  dirtyPaths: string[]
  srcSha: string
  deps: Record<string, string>
  corpus: string
  scorerSha: string
  scorerDirtyPaths: string[]
  suite: { commit: string | null; dirtyPaths: string[]; sha: string }
}

export const serialisable = (p: CodeProvenance): SerialisableProvenance => ({
  commit: p.commit,
  dirtyPaths: p.dirtyPaths,
  srcSha: p.srcSha,
  deps: p.deps,
  corpus: p.corpus,
  scorerSha: p.scorerSha,
  scorerDirtyPaths: p.scorerDirtyPaths,
  suite: { commit: p.suite.commit, dirtyPaths: p.suite.dirtyPaths, sha: p.suite.sha },
})

/**
 * The gate a collector runs before it produces anything: refuse to spend a model call (or a
 * scoring pass) on numbers that cannot be cited. `--allow-dirty=dev` is an escape hatch for
 * digging, and it says so on every line it prints, so an exploratory run cannot be mistaken for
 * evidence after the fact.
 */
export function collectGate(opts: {
  scorer: string[]
  corpus?: string
  argv?: string[]
  allowFlag?: string
  /** injectable: a caller (or a test) that already knows what it is about to run against */
  provenance?: CodeProvenance
}): number {
  const allowFlag = opts.allowFlag ?? '--allow-dirty=dev'
  const prov = opts.provenance ?? codeProvenance({ scorer: opts.scorer })
  const problems = staleness(prov, opts.corpus ? { corpus: opts.corpus } : undefined)
  if (!problems.length) return 0
  if ((opts.argv ?? []).includes(allowFlag)) {
    console.error(`EXPLORATORY (${allowFlag}): ${problems.join('; ')}`)
    console.error('这些数字不得写进论文、不得进提交版生成物；它们没有可检出的出处。')
    return 0
  }
  for (const p of problems) console.error(p)
  console.error(`refusing to collect: these numbers could not be cited. Commit, or pass ${allowFlag} for a scratch run.`)
  return 1
}

/** The citability of a stored run, recomputed from what it recorded. */
export function storedStaleness(
  code: SerialisableProvenance | undefined,
  current: { corpus: string }
): string[] {
  if (!code) return ['这批数字没有记录代码状态：来自哪个实现、哪套判据都无从查证']
  const problems: string[] = []
  if (code.commit === null) problems.push('采数时所在目录不是 git 仓库：没有可引用的提交')
  if (code.dirtyPaths.length)
    problems.push(
      `采数时实现未提交（${code.dirtyPaths.slice(0, 3).join(', ')}${code.dirtyPaths.length > 3 ? ' …' : ''}）`
    )
  if (code.scorerDirtyPaths.length)
    problems.push(
      `采数时评分代码未提交（${code.scorerDirtyPaths.slice(0, 3).join(', ')}${code.scorerDirtyPaths.length > 3 ? ' …' : ''}）—— 数字出自一段检不出来的裁判代码`
    )
  if (code.suite.dirtyPaths.length)
    problems.push(`采数时判据包未提交（${code.suite.dirtyPaths.slice(0, 3).join(', ')}）`)
  if (code.corpus !== current.corpus)
    problems.push(
      `判据已变：这批数字来自 ${code.corpus.slice(0, 12)}…，现在的语料是 ${current.corpus.slice(0, 12)}… — 重新采集`
    )
  return problems
}

/** `scorerDirtyPaths`: the code that *judges* — the bench scorers, or this package's own runners.
 * Uncommitted judging code is exactly as unreproducible as uncommitted implementation code: the
 * number came out of something no one can check out again. */
export type CodeProvenance = RepoState & {
  scorerDirtyPaths: string[]
  srcSha: string
  deps: Record<string, string>
  /** the criteria these numbers were computed against */
  corpus: string
  /** fingerprint of the scoring / parsing code that turns bytes into a number */
  scorerSha: string
  /** the criteria package itself: its commit, and the fingerprint of the code that judged */
  suite: RepoState & { sha: string }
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

/**
 * The criteria package as installed. In the workspace that is the sibling checkout (which has
 * `src/`, so the generator's source can be fingerprinted); for a published consumer the anchor is
 * the package's own `package.json`, which only has `dist/`.
 */
export function suiteRoot(): string {
  const sibling = join(PKG, '..', 'nobj-conformance')
  if (existsSync(join(sibling, 'package.json'))) return sibling
  try {
    return dirname(createRequire(join(PKG, 'package.json')).resolve('@isdk/nobj-conformance/package.json'))
  } catch {
    return ''
  }
}

/**
 * State of the criteria/generator package. Its `src/` is fingerprinted when present: the report must
 * say which generator version judged the run, otherwise "the report" and "the code that made the
 * report" drift apart with nothing to show it.
 */
export function suiteState(): RepoState & { sha: string } {
  const root = suiteRoot()
  if (!root || !existsSync(join(root, 'package.json')))
    return { commit: null, dirtyPaths: [], root, sha: 'no-suite' }
  const judged = existsSync(join(root, 'src'))
    ? [...hashedFiles(join(root, 'src')), ...hashedFiles(join(root, 'py'))]
    : [...hashedFiles(join(root, 'dist')), ...hashedFiles(root).filter(([p]) => p === 'package.json')]
  const watched = existsSync(join(root, 'src'))
    ? ['src', 'cases', 'examples', 'py', 'package.json']
    : ['package.json', 'dist']
  return { ...repoState(root, watched), sha: fingerprint(judged) }
}

/**
 * Collect the state of everything a number depends on.
 * `scorer` defaults to this package's `bench/` + `conformance/` code.
 */
export function codeProvenance(
  opts: { root?: string; watch?: string[]; scorer?: string[] } = {}
): CodeProvenance {
  const root = opts.root ?? PKG
  const watch = opts.watch ?? ['src', 'package.json', 'pnpm-lock.yaml']
  const scorerPaths = opts.scorer ?? ['bench', 'conformance']
  return {
    ...repoState(root, watch),
    scorerDirtyPaths: repoState(root, scorerPaths).dirtyPaths,
    srcSha: srcSha(join(root, 'src')),
    deps: implDeps(root),
    corpus: corpusSha(),
    scorerSha: fingerprint(
      scorerPaths.flatMap((p) =>
        hashedFiles(join(root, p))
          .filter(([f]) => /\.(ts|mts)$/.test(f))
          .map(([f, bytes]) => [`${p}/${f}`, bytes] as [string, Buffer])
      )
    ),
    suite: suiteState(),
  }
}

/**
 * Why these numbers may not be quoted, as human-readable sentences. Empty means citable.
 * A dirty tree is a refusal; an older commit is not (committed numbers stay valid, they just age).
 */
export function staleness(p: CodeProvenance, current?: { corpus?: string }): string[] {
  const problems: string[] = []
  for (const s of [p, p.suite]) {
    if (isDirty(s))
      problems.push(
        `${relative(PKG, s.root) || '.'} 有 ${s.dirtyPaths.length} 个未提交的改动（${s.dirtyPaths.slice(0, 3).join(', ')}${s.dirtyPaths.length > 3 ? ' …' : ''}）：未提交的实现不能产出可引用结果`
      )
    if (s.commit === null)
      problems.push(`${relative(PKG, s.root) || '.'} 不是 git 仓库：结果无法追到某一次提交`)
  }
  if (p.scorerDirtyPaths?.length)
    problems.push(
      `评分代码有 ${p.scorerDirtyPaths.length} 个未提交的改动（${p.scorerDirtyPaths.slice(0, 3).join(', ')}${p.scorerDirtyPaths.length > 3 ? ' …' : ''}）：未提交的裁判和未提交的实现一样，产不出可引用的结果`
    )
  if (current?.corpus && current.corpus !== p.corpus)
    problems.push(`判据已变：这批数字来自 ${p.corpus}，现在的语料是 ${current.corpus} — 重新采集`)
  return problems
}
