// SPDX-License-Identifier: Apache-2.0
/**
 * Documentation hygiene for the library.
 *
 * Every count that was ever written into prose here went stale, and nothing failed when it did: a
 * README claimed "76 core / 71 full" for a corpus of 79/75, another documented 11 generated cases for
 * a file holding 23, and `pnpm run nobj:conformance` has never existed. A stale number in a doc is
 * worse than no number: it is the reason a reader stops trusting the report. So the docs are checked,
 * not re-proofread:
 *
 *   1. a documented command exists — in this package, or in the package the doc names with `--filter`,
 *   2. a documented path exists, resolved across the repository split (the criteria, the measurements
 *      and the manuscript live in `@isdk/nobj-paper`; the corpus and the second implementation are the
 *      `conformance/` package inside it),
 *   3. no README hand-copies a conformance or cross-implementation count — the report is generated,
 *   4. the defect ledger may keep numbers, but only as a stamped time slice, and its index rows must
 *      name commits this repository still has.
 *
 * The split is why (2) resolves outside this package: a doc that tells someone to edit a file that is
 * no longer here is how a forked corpus gets written.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const PKG = join(dirname(fileURLToPath(import.meta.url)), '..')
/** The workspace root: docs cite neighbouring packages by path (`../mailbox/…`). */
const WS = join(PKG, '..')
/** The evidence repository: measurements, manuscript, generated reports. */
const EVIDENCE = join(WS, 'nobj-paper')
/** The criteria: a directory inside the evidence repository, and never a package of its own. */
const CRITERIA = join(EVIDENCE, 'criteria')

const DOCS = [
  'README.md',
  'README.cn.md',
  'CONTRIBUTING.cn.md',
  'natural-language-object.cn.md',
  ...(existsSync(join(PKG, 'guides'))
    ? readdirSync(join(PKG, 'guides'))
        .filter(f => f.endsWith('.md'))
        .map(f => `guides/${f}`)
    : []),
].filter((f, i, a) => a.indexOf(f) === i && existsSync(join(PKG, f)))

const LEDGERS = ['ISSUES.md']

const read = (file: string) => readFileSync(join(PKG, file), 'utf-8')
const scriptsOf = (dir: string) => {
  try {
    return Object.keys((JSON.parse(readFileSync(join(dir, 'package.json'), 'utf-8')) as { scripts: Record<string, string> }).scripts)
  } catch {
    return []
  }
}
const scripts = scriptsOf(PKG)

/** pnpm's own subcommands and node tooling — not this package's scripts */
const PNPM_BUILTIN = new Set([
  'add', 'dlx', 'exec', 'i', 'install', 'link', 'list', 'pack', 'patch', 'prune', 'remove', 'rebuild',
  'run', 'test', 'uninstall', 'unlink', 'up', 'update', 'why', 'workspace', 'workspaces', 'tsx', 'vitest',
  'eslint', 'prettier', 'tsc', 'python3', 'commit-and-tag-version', 'clean', 'ci',
])

/** The packages a doc may point a command at, and where their manifests are. Only `@isdk/nobj` ships. */
const OTHERS: Record<string, string> = {
  '@isdk/nobj-paper': EVIDENCE,
}

// Instructions must resolve; records may name things that are gone — that is what a ledger is for.
// A ledger entry is only allowed to mention a dead command/path when the same line says so.
const DEAD = /不存在|尚未|已删|删掉|删除|曾经|当时|之前|已废弃|失效|解析不到|已改名|历史|拆|moved/i

describe('documented commands', () => {
  it('every `pnpm <script>` in the docs is a real script of some package', () => {
    const dead: string[] = []
    for (const doc of DOCS) {
      for (const line of read(doc).split('\n')) {
        for (const m of line.matchAll(/\bpnpm\s+(?:(--filter\s+\S+)\s+|-\S+\s+)*(?:run\s+)?([a-z][a-z0-9:_-]*)/g)) {
          const filter = m[1]?.replace(/^--filter\s+/, '')
          const name = m[2]
          if (filter) {
            const dir = OTHERS[filter]
            // a filter naming a package this repository does not point at is not this gate's business
            if (!dir || !existsSync(join(dir, 'package.json'))) continue
            if (!scriptsOf(dir).includes(name)) dead.push(`${doc}: --filter ${filter} ${name}`)
            continue
          }
          if (PNPM_BUILTIN.has(name) || scripts.includes(name)) continue
          if (LEDGERS.includes(doc) && DEAD.test(line)) continue
          dead.push(`${doc}: pnpm ${name}`)
        }
      }
    }
    expect(dead.join('\n')).toBe('')
  })

  it('the scripts a reader is told to run are the ones that exist here', () => {
    // the entry points matter: a README whose commands all resolve elsewhere teaches the reader that
    // this repository is not where the work happens
    const readme = read('README.md')
    for (const s of ['test', 'build', 'typecheck']) expect(scripts, `README expects a \`${s}\` script`).toContain(s)
    expect(readme).toMatch(/pnpm (?:run )?test/)
  })

  it('no doc names a package that does not exist', () => {
    // `@isdk/nobj-conformance` used to be a package; the criteria are a directory in the evidence
    // repository now. A doc that names a package nobody can resolve sends the reader to a 404 — so
    // names are checked against the workspace (which is where these packages live), not against memory.
    const names = new Set<string>()
    for (const dir of [WS, join(WS, '..', 'apps'), join(WS, '..', '..')]) {
      if (!existsSync(dir)) continue
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        if (!e.isDirectory()) continue
        try {
          names.add((JSON.parse(readFileSync(join(dir, e.name, 'package.json'), 'utf-8')) as { name?: string }).name ?? '')
        } catch {
          /* a directory without a manifest is not a package */
        }
      }
    }
    const unknown: string[] = []
    for (const doc of DOCS)
      for (const line of read(doc).split('\n'))
        for (const m of line.matchAll(/@isdk\/[a-z][a-z0-9-]*/g))
          if (!names.has(m[0]) && !DEAD.test(line)) unknown.push(`${doc}: ${m[0]}`)
    expect([...new Set(unknown)].join('\n')).toBe('')
  })
})

const PATH_REF =
  /`((?:\.{1,2}\/|src\/|test\/|guides\/|docs\/|conformance\/|cases\/|examples\/|py\/|bench\/|paper\/|results\/|runner\/|packages\/|programable-prompt-engine\/|wiki\/)[A-Za-z0-9_./*-]*\.(?:md|ts|py|json|mjs|cjs|mts))/g

/**
 * Where a path written in an older form means today. Prose is not rewritten when files move — the
 * ledger especially must keep the paths it saw — but a pointer still has to land on a real file.
 */
const MOVED: Array<[string, string]> = [
  // the criteria and the instruments left this repository for the evidence repository
  ['conformance/cases/', 'cases/'],
  ['conformance/py/', 'py/'],
  ['conformance/examples/', 'examples/'],
  ['conformance/OPEN-QUESTIONS.md', 'OPEN-QUESTIONS.md'],
  ['conformance/README.md', 'README.md'],
  ['conformance/REPORT.md', 'results/REPORT.md'],
  ['conformance/REPORT.json', 'results/REPORT.json'],
  ['conformance/conformance.test.ts', 'runner/conformance.test.ts'],
  ['test/nobj-roundtrip.test.ts', 'runner/roundtrip.test.ts'],
  ['src/stats.ts', 'src/stats.ts'],
  ['test/second-impl.test.ts', 'test/second-impl.test.ts'],
  ['cases/', 'cases/'],
  ['py/', 'py/'],
  ['examples/', 'examples/'],
  ['bench/', 'bench/'],
  ['paper/', 'paper/'],
]

/** Resolve a documented path: here, relative to the doc, in the workspace, in the criteria, in the evidence repo. */
function pathExists(doc: string, p: string): boolean {
  const base = dirname(join(PKG, doc))
  // `packages/<name>/…` is how the workspace root is written about; this package is one level down
  const wsRoot = p.startsWith('packages/') ? join(WS, p.slice('packages/'.length)) : null
  const candidates = [p, join(base, p), join(WS, p), join(PKG, p), ...(wsRoot ? [wsRoot] : [])]
  for (const [from, to] of MOVED) {
    if (!p.startsWith(from)) continue
    const rest = to + p.slice(from.length)
    candidates.push(join(CRITERIA, rest), join(EVIDENCE, rest))
  }
  // a path written in today's form still has to land, whichever of the three repositories owns it
  candidates.push(join(CRITERIA, p), join(EVIDENCE, p))
  return candidates.some(existsSync)
}

/** Which repository owns a documented path that this repository does not have? */
function ownerOf(p: string): '@isdk/nobj-paper' | null {
  if (existsSync(join(PKG, p))) return null
  for (const [from, to] of [...MOVED, [p, '']]) {
    if (!p.startsWith(from)) continue
    const rest = to ? to + p.slice(from.length) : p
    // the criteria live inside the evidence repository, so both checks name the same owner
    if (existsSync(join(CRITERIA, rest)) || existsSync(join(EVIDENCE, rest))) return '@isdk/nobj-paper'
  }
  return null
}

describe('documented paths', () => {
  it('resolve to a file that exists (here, or in the evidence repository — criteria included)', () => {
    const missing: string[] = []
    for (const doc of DOCS) {
      for (const line of read(doc).split('\n')) {
        for (const m of line.matchAll(PATH_REF)) {
          const p = m[1]
          // a wildcard in a doc pattern is a class of files, not one file
          if (p.includes('*')) continue
          if (!pathExists(doc, p) && !DEAD.test(line)) missing.push(`${doc}: ${p}`)
        }
      }
    }
    expect(missing.join('\n')).toBe('')
  })

  it('a path that belongs to another repository names that repository in the same block', () => {
    // The split's failure mode is a reader editing a copy that no longer exists. Naming the owner is
    // what turns "conformance/cases/…" from a stale path into a pointer that still lands. The unit is a
    // block (a paragraph, a list item, a table row), not a line: prose here is hard-wrapped, and a
    // sentence that starts "in `@isdk/nobj-paper`:" and then names five files is a named sentence.
    const bad: string[] = []
    for (const doc of DOCS) {
      for (const block of read(doc).split(/\n\s*\n/)) {
        for (const m of block.matchAll(PATH_REF)) {
          if (m[1].includes('*') || DEAD.test(m[0])) continue
          const owner = ownerOf(m[1])
          if (owner && !block.includes(owner)) bad.push(`${doc}: ${m[1]} (${owner})`)
        }
      }
    }
    expect(bad.join('\n')).toBe('')
  })
})

describe('the docs do not copy conformance numbers', () => {
  // A count next to a conformance noun is a copy of a report this repository no longer generates. The
  // evidence repository regenerates it on every corpus change, so nothing here may restate it.
  const COUNT = /(\d{1,4})\s*(cases?|条用例|条|probes?\b|探针|graded|判定|passed|files?\b|divergences?\b|分歧)/i
  const CONFORM = /conformance|一致性|round-?trip|往返|REPORT|core-0\.1|语料|divergence/i

  it.each(DOCS.filter(d => !LEDGERS.includes(d)))('%s states none of them', doc => {
    const offenders = read(doc)
      .split('\n')
      .filter(l => CONFORM.test(l) && COUNT.test(l) && !DEAD.test(l))
      .map(l => l.slice(0, 90))
    expect(offenders.join('\n')).toBe('')
  })

  it.each(['README.md', 'README.cn.md', 'CONTRIBUTING.cn.md'])('%s points at the evidence repository instead', doc => {
    // three code identities, and this repository is only one of them
    expect(read(doc)).toContain('@isdk/nobj-paper')
    expect(read(doc)).toMatch(/criteria\//)
  })
})

describe('the ledger holds open items and an index only', () => {
  // The rule: a defect that is fixed leaves the ledger and lives in the commit message instead.
  // Without this test the file drifts back into a running log within a month — and a running log is
  // where stale numbers and "fixed" entries nobody re-reads come from.
  const text = read('ISSUES.md')
  const headings = text.split('\n').filter(l => /^## I-\d+/.test(l))
  const live = new Set(headings.map(l => l.match(/^## (I-\d+)/)![1]))
  const closed = new Map<string, string>()
  for (const m of text.matchAll(/^\|\s*(I-\d+)\s*\|.*`([0-9a-f]{7,40})`\s*\|\s*$/gm)) closed.set(m[1], m[2])

  it('no entry claims the problem is already fixed', () => {
    const FIXED = /已修复|已修|已实现|已结|已补|✅/
    expect(headings.filter(h => FIXED.test(h))).toEqual([])
  })

  it('every `I-xx` cited in this repository resolves to an entry or an index row', () => {
    // Deleting prose without leaving an index turns citations into pointers at nothing: the ids are
    // quoted in code comments and in the guides.
    const files = [...DOCS]
    for (const dir of ['src', 'test']) {
      const abs = join(PKG, dir)
      if (!existsSync(abs)) continue
      for (const f of readdirSync(abs)) if (/\.m?ts$/.test(f)) files.push(`${dir}/${f}`)
    }
    const unresolved: string[] = []
    for (const f of files) {
      for (const m of readFileSync(join(PKG, f), 'utf-8').matchAll(/\bI-(\d{1,3})\b/g)) {
        const id = `I-${m[1]}`
        if (!live.has(id) && !closed.has(id)) unresolved.push(`${f}: ${id}`)
      }
    }
    expect(unresolved).toEqual([])
  })

  it('an index row names a commit that really exists and really touched this ledger', () => {
    // The index is the ledger's claim that closed items are recoverable: a row pointing at a commit
    // that never touched the ledger is a row that cannot be checked, which is the same as no row.
    // Both paths count: the ledger moved from `conformance/ISSUES.md` to the repository root when the
    // evidence moved out, and history keeps the old name.
    const names = ['ISSUES.md', 'conformance/ISSUES.md']
    const bad: string[] = []
    for (const [id, hash] of closed) {
      try {
        execFileSync('git', ['cat-file', '-e', `${hash}^{commit}`], { cwd: PKG, stdio: 'ignore' })
      } catch {
        bad.push(`${id}: ${hash} is not a commit of this repository`)
        continue
      }
      const touched = execFileSync('git', ['show', '--name-only', '--format=', hash], { cwd: PKG, encoding: 'utf-8' })
      const hit = touched.split('\n').some(l => names.includes(l.trim()))
      if (!hit) bad.push(`${id}: ${hash} never touched ${names.join(' or ')}`)
    }
    expect(bad).toEqual([])
  })

  it('the index and the entries do not both hold the same id', () => {
    expect([...closed.keys()].filter(id => live.has(id))).toEqual([])
  })
})

describe('the ledger stamps the numbers it keeps', () => {
  // History must not be rewritten, but it must not read like the present either. The ledger states
  // measured numbers on purpose (that is what an evidence log is), so the settlement is per entry:
  // the heading says when it was written, and everything under it is that time slice.
  const SCALE = /语料 \d+|\d+ (?:passed|条|cases\b|files\b)|\d+ files \/ \d+|→\s*\d+ 条|判定 \d+|\d+ 判定|touch CJK|含 CJK/
  const DATE = /20\d\d-\d\d-\d\d/

  it.each(LEDGERS)('%s: every entry that states numbers says when', doc => {
    const undated: string[] = []
    let heading = '(preamble)'
    let dated = true
    let scale = false
    const flush = () => {
      if (scale && !dated) undated.push(heading)
    }
    let fence = false
    for (const line of read(doc).split('\n')) {
      if (/^\s*```/.test(line)) fence = !fence
      if (fence) continue // a transcript inside a fence is verbatim evidence, not a claim
      if (/^#{2,3} /.test(line)) {
        flush()
        heading = line.slice(0, 80)
        dated = DATE.test(line)
        scale = false
        continue
      }
      if (SCALE.test(line)) scale = true
    }
    flush()
    expect(undated).toEqual([])
  })
})
