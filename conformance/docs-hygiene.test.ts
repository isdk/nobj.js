// SPDX-License-Identifier: Apache-2.0
/**
 * Documentation hygiene.
 *
 * Every count that was ever written into prose here went stale, and nothing failed when it did:
 * `conformance/README.md` documented 11 generated cases for a file holding 23, the README claimed
 * "76 core / 71 full" for a corpus of 79/75, and `pnpm run nobj:conformance` has never existed.
 * A stale number in a doc is worse than no number: it is the reason a reader stops trusting the
 * report. So the docs are checked, not re-proofread:
 *
 *   1. a documented command must exist — in this package, or in the suite package when the doc
 *      writes the `--filter @isdk/nobj-conformance` form,
 *   2. a documented path must exist, resolved across the package split (the corpus, the rulings
 *      ledger and the second implementation moved to `@isdk/nobj-conformance`),
 *   3. the READMEs carry no hand-copied conformance counts — they point at the generated report,
 *   4. the ledger (ISSUES) may keep numbers, but only stamped as a time slice,
 *   5. `pnpm conformance:stats` and the committed report agree with each other,
 *   6. the paper's claims are stated as C1/C2/C3 and no engineering artifact is sold as their
 *      evidence,
 *   7. after the split: an instructional doc that points at criteria must name the package that
 *      owns them, so nobody edits a deleted copy.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { relative } from 'node:path'
import { dirname, join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PKG_ROOT as SUITE_ROOT, corpusStats } from '@isdk/nobj-conformance'
import { PKG } from './stamps'

const DOCS = [
  'README.md',
  'README.cn.md',
  'CONTRIBUTING.cn.md',
  'paper/README.md',
  'bench/tolerance/README.md',
  'conformance/README.md',
  'conformance/ISSUES.md'
]

const LEDGERS = ['conformance/ISSUES.md']

/** Collect `dir` recursively (bounded) into `out`, as absolute paths. */
function walkUnder(dir: string, exts: string[], out: string[], limit = 600): void {
  if (!existsSync(dir)) return
  const stack = [dir]
  let n = 0
  while (stack.length && n < limit) {
    const d = stack.pop()!
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name)
      if (e.isDirectory()) {
        if (!['node_modules', 'dist', '.out', '.git', '__pycache__'].includes(e.name)) stack.push(p)
      } else if (exts.some(x => e.name.endsWith(x))) {
        out.push(p)
        n++
      }
    }
  }
}
// Instructions must resolve; records may name things that are gone — that is what a ledger is for.
// A ledger entry is only allowed to mention a dead command/path when the same line says so.
const DEAD = /不存在|尚未|已删|删掉|删除|曾经|当时|之前|已废弃|失效|解析不到|已改名|历史|拆|moved/
const READMES = ['README.md', 'README.cn.md']

/**
 * What moved to `@isdk/nobj-conformance` and where it went. References in prose stay written the way
 * they were written — they still point at real files, the files just live in the criteria package
 * now (the ledger records history; rewriting it would destroy the history).
 */
const MOVED: Array<[string, string]> = [
  ['conformance/cases/', 'cases/'],
  ['conformance/py/', 'py/'],
  ['conformance/corpus.ts', 'src/corpus.ts'],
  ['conformance/report.ts', 'src/report.ts'],
  ['conformance/stats.ts', 'src/stats.ts'],
  ['conformance/validate.ts', 'src/validate.ts'],
  ['conformance/extract-examples.ts', 'src/extract-examples.ts'],
  ['conformance/run-py.ts', 'src/run-py.ts'],
  ['conformance/second-impl.test.ts', 'test/second-impl.test.ts'],
  ['conformance/validate.test.ts', 'test/validate.test.ts'],
  ['conformance/OPEN-QUESTIONS.md', 'OPEN-QUESTIONS.md'],
  ['examples/', 'examples/'],
  // bare `cases/…` and `py/…` are how the criteria package writes its own paths
  ['cases/', 'cases/'],
  ['py/', 'py/'],
  // the criteria package writes about itself with root-relative paths; prose here copies that form
  ['src/corpus.ts', 'src/corpus.ts'],
  ['src/report.ts', 'src/report.ts'],
  ['src/stats.ts', 'src/stats.ts'],
  ['src/validate.ts', 'src/validate.ts'],
  ['src/run-py.ts', 'src/run-py.ts'],
  ['src/extract-examples.ts', 'src/extract-examples.ts'],
  ['src/index.ts', 'src/index.ts'],
  ['test/second-impl.test.ts', 'test/second-impl.test.ts'],
  ['test/validate.test.ts', 'test/validate.test.ts'],
  ['test/docs.test.ts', 'test/docs.test.ts'],
  ['test/report.test.ts', 'test/report.test.ts'],
  ['test/pack.test.ts', 'test/pack.test.ts'],
  ['OPEN-QUESTIONS.md', 'OPEN-QUESTIONS.md'],
]

/** Resolve a documented path against this repository, then against the criteria package. */
function pathExists(doc: string, p: string): boolean {
  const base = dirname(join(PKG, doc))
  const candidates = [p, join(base, p), resolve(PKG, '..', p), resolve(PKG, '..', '..', p)]
  for (const [from, to] of MOVED) if (p.startsWith(from)) candidates.push(join(SUITE_ROOT, to + p.slice(from.length)))
  return candidates.some(existsSync)
}

/** Does this documented path belong to the criteria package rather than to this repository? */
function movedOut(p: string): boolean {
  return MOVED.some(([from]) => p.startsWith(from)) && !existsSync(join(PKG, p))
}

const read = (file: string) => readFileSync(join(PKG, file), 'utf-8')
const scripts = Object.keys((JSON.parse(read('package.json')) as { scripts: Record<string, string> }).scripts)
const suiteScripts = Object.keys(
  (JSON.parse(readFileSync(join(SUITE_ROOT, 'package.json'), 'utf-8')) as { scripts: Record<string, string> }).scripts
)

/** pnpm's own subcommands and node tooling — not this package's scripts */
const PNPM_BUILTIN = new Set([
  'add', 'dlx', 'exec', 'i', 'install', 'link', 'list', 'pack', 'patch', 'prune', 'remove', 'rebuild',
  'run', 'test', 'uninstall', 'unlink', 'up', 'update', 'why', 'workspace', 'workspaces', 'tsx', 'vitest',
  'eslint', 'prettier', 'tsc', 'python3', 'commit-and-tag-version', 'clean'
])

describe('documented commands', () => {
  it('every `pnpm <script>` in the docs is a real script of this package', () => {
    const dead: string[] = []
    for (const doc of DOCS) {
      for (const line of read(doc).split('\n')) {
        for (const m of line.matchAll(/\bpnpm\s+(?:(--filter\s+\S+)\s+|-\S+\s+)*(?:run\s+)?([a-z][a-z0-9:_-]*)/g)) {
          // A command qualified with `--filter <pkg>` belongs to another package: the dedicated test
          // below checks it against that package's scripts. Checking it here would reject every
          // correct cross-package instruction.
          if (m[1] && !m[1].includes('@isdk/nobj ')) continue
          const name = m[2]
          if (PNPM_BUILTIN.has(name) || scripts.includes(name)) continue
          if (LEDGERS.includes(doc) && DEAD.test(line)) continue
          dead.push(`${doc}: pnpm ${name}`)
        }
      }
    }
    expect(dead).toEqual([])
  })

  it('a documented `--filter @isdk/nobj-conformance <script>` exists over there', () => {
    const missing: string[] = []
    for (const doc of DOCS) {
      for (const m of read(doc).matchAll(/--filter\s+@isdk\/nobj-conformance\s+(?:run\s+)?([a-z][a-z0-9:_-]*)/g))
        if (!suiteScripts.includes(m[1])) missing.push(`${doc}: ${m[1]}`)
    }
    expect(missing).toEqual([])
  })

  it('the documented entry point is the one that runs everything', () => {
    // the README must show a command that actually ends in a report, otherwise readers run
    // `conformance:ref` and think they saw the cross-implementation result
    expect(read('README.md')).toMatch(/pnpm (?:run )?conformance(?!:ref)/)
  })
})

const PATH_REF = /`((?:\.{1,2}\/|src\/|conformance\/|cases\/|examples\/|py\/|bench\/|packages\/|programable-prompt-engine\/|docs\/|wiki\/|paper\/|test\/)[A-Za-z0-9_.\/-]*\.(?:md|ts|py|json|mjs|cjs|mts))`/g

describe('documented paths', () => {
  it('resolve to a file that exists (here, or in the criteria package)', () => {
    const missing: string[] = []
    for (const doc of DOCS) {
      for (const line of read(doc).split('\n')) {
        for (const m of line.matchAll(PATH_REF)) {
          const p = m[1]
          if (!pathExists(doc, p) && !DEAD.test(line)) missing.push(`${doc}: ${p}`)
        }
      }
    }
    expect(missing).toEqual([])
  })

  it('an instructional doc never points at criteria as if they were still in this repo', () => {
    // The split's failure mode is a reader editing a copy: the corpus, the rulings and the second
    // implementation are gone from this repository. A doc may name their old paths only when the same
    // line says which package owns them now.
    const bad: string[] = []
    for (const doc of DOCS.filter(d => !LEDGERS.includes(d))) {
      for (const line of read(doc).split('\n')) {
        for (const m of line.matchAll(PATH_REF)) {
          if (!movedOut(m[1])) continue
          if (!/@isdk\/nobj-conformance/.test(line)) bad.push(`${doc}: ${m[1]}`)
        }
      }
    }
    expect(bad).toEqual([])
  })
})

describe('the docs do not copy conformance numbers', () => {
  // A count next to a conformance noun is a copy of the report, and the report regenerates on every
  // corpus change. `pnpm conformance:stats` is where a number is allowed to live. A doc may still
  // cite an old number to explain how it went stale — then the same line has to say it is old.
  const COUNT = /(\d{2,4})\s*(cases|条用例|条|probes?\b|探针|graded|判定|passed|files\b|touch CJK|含 CJK)/
  const CONFORM = /conformance|一致性|round-?trip|往返|REPORT\.md|core-0\.1|语料/i

  // the ledger is the exception: stating measured numbers is its job, and the rule that keeps it
  // honest is the per-entry date stamp (checked below)
  it.each(DOCS.filter(d => !LEDGERS.includes(d)))('%s states none of them', doc => {
    const offenders = read(doc)
      .split('\n')
      .filter(l => CONFORM.test(l) && COUNT.test(l) && !DEAD.test(l))
      .map(l => l.slice(0, 90))
    expect(offenders).toEqual([])
  })

  it.each(READMES)('%s points at the generated report instead', doc => {
    expect(read(doc)).toContain('conformance/REPORT.md')
    expect(read(doc)).toContain('conformance:stats')
  })

  it.each([...READMES, 'conformance/README.md', 'CONTRIBUTING.cn.md'])('%s names the package that owns the criteria', doc => {
    expect(read(doc)).toContain('@isdk/nobj-conformance')
  })
})

describe('the ledger stamps the numbers it keeps', () => {
  // History must not be rewritten, but it must not read like the present either. The ledger states
  // measured numbers on purpose (that is what an evidence log is), so the settlement is per entry:
  // the heading says when it was written, and everything under it is that time slice.
  const SCALE = /\u8bed\u6599 \d+|\d+ (?:passed|\u6761|cases\b|files\b)|\d+ files \/ \d+|\u2192\s*\d+ \u6761|\u5224\u5b9a \d+|\d+ \u5224\u5b9a/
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

describe('the ledger holds open items and an index only', () => {
  // The rule: a defect that is fixed leaves the ledger and lives in the commit message instead.
  // Without this test the file drifts back into a running log within a month — and a running log is
  // where stale numbers and "fixed" entries nobody re-reads come from.
  const text = read('conformance/ISSUES.md')
  const headings = text.split('\n').filter(l => /^## I-\d+/.test(l))
  const live = new Set(headings.map(l => l.match(/^## (I-\d+)/)![1]))
  const closed = new Map<string, string>()
  for (const m of text.matchAll(/^\|\s*(I-\d+)\s*\|.*`([0-9a-f]{7,40})`\s*\|\s*$/gm)) closed.set(m[1], m[2])

  it('no entry claims the problem is already fixed', () => {
    const FIXED = /已修复|已修|已实现|已结|已补|✅/
    expect(headings.filter(h => FIXED.test(h))).toEqual([])
  })

  it('every `I-xx` cited anywhere in either repository resolves to an entry or an index row', () => {
    // Deleting prose without leaving an index turns citations into pointers at nothing: the ids are
    // quoted in code comments, in the corpus (`ruling` / `issues`), in bench docs and in the suite README.
    const roots = [
      ['src', ['.ts']], ['test', ['.ts']], ['bench', ['.mts']], ['conformance', ['.ts', '.mts']],
    ] as Array<[string, string[]]>
    const files: string[] = [...DOCS]
    const walk = (dir: string, exts: string[], limit = 400) => {
      const abs = join(PKG, dir)
      if (!existsSync(abs)) return
      const stack = [abs]
      let n = 0
      while (stack.length && n < limit) {
        const d = stack.pop()!
        for (const e of readdirSync(d, { withFileTypes: true })) {
          const p = join(d, e.name)
          if (e.isDirectory()) {
            if (!['node_modules', 'dist', '.out', '.git'].includes(e.name)) stack.push(p)
          } else if (exts.some(x => e.name.endsWith(x))) {
            files.push(relative(PKG, p))
            n++
          }
        }
      }
    }
    for (const [dir, exts] of roots) walk(dir, exts)
    // the criteria repository cites these ids too (its README, its rulings ledger, the corpus itself)
    for (const rel of ['README.md', 'OPEN-QUESTIONS.md']) if (existsSync(join(SUITE_ROOT, rel))) files.push(`@isdk/nobj-conformance/${rel}`)
    const suiteFiles: string[] = []
    for (const dir of ['src', 'test', 'py', 'cases', 'examples']) walkUnder(join(SUITE_ROOT, dir), ['.ts', '.py', '.json', '.md'], suiteFiles)
    for (const abs of suiteFiles) files.push(`@isdk/nobj-conformance/${relative(SUITE_ROOT, abs)}`)

    const unresolved: string[] = []
    for (const f of files) {
      const abs = f.startsWith('@isdk/nobj-conformance/') ? join(SUITE_ROOT, f.slice('@isdk/nobj-conformance/'.length)) : join(PKG, f)
      if (!existsSync(abs)) continue
      for (const m of readFileSync(abs, 'utf-8').matchAll(/\bI-(\d{1,3})\b/g)) {
        const id = `I-${m[1]}`
        if (!live.has(id) && !closed.has(id)) unresolved.push(`${f}: ${id}`)
      }
    }
    expect(unresolved).toEqual([])
  })

  it('an index row names a commit that really exists and really touched this ledger', () => {
    const bad: string[] = []
    for (const [id, hash] of closed) {
      try {
        execFileSync('git', ['cat-file', '-e', `${hash}^{commit}`], { cwd: PKG, stdio: 'ignore' })
      } catch {
        bad.push(`${id}: ${hash} is not a commit of this repository`)
        continue
      }
      const touched = execFileSync('git', ['show', '--name-only', '--format=', hash], { cwd: PKG, encoding: 'utf-8' })
      if (!touched.split('\n').some(l => l.trim() === 'conformance/ISSUES.md')) bad.push(`${id}: ${hash} never touched conformance/ISSUES.md`)
    }
    expect(bad).toEqual([])
  })

  it('the index and the entries do not both hold the same id', () => {
    expect([...closed.keys()].filter(id => live.has(id))).toEqual([])
  })
})

describe('stats and the committed report agree', () => {
  const s = corpusStats()
  const report = JSON.parse(read('conformance/REPORT.json')) as { cases: number; gradedCases: number; probeCases: number }

  it('same corpus, same counts', () => {
    expect(s.cases).toBe(report.cases)
    expect(s.graded).toBe(report.gradedCases)
    expect(s.probes).toBe(report.probeCases)
  })

  it('per-file counts add up to the corpus', () => {
    expect(s.perFile.reduce((a: number, f: { cases: number }) => a + f.cases, 0)).toBe(s.cases)
    expect(s.probes).toBe(s.perFile.reduce((a: number, f: { probes: number }) => a + f.probes, 0))
  })
})

describe('what the paper claims', () => {
  // The reframing is a rule, not a paragraph: the paper's claim is how structured text changes model
  // behaviour (C1/C2/C3). Cross-implementation agreement is engineering insurance. Before this test,
  // four docs sold "spec + conformance suite + two implementations + round-trip" as the paper.
  const PAPER_DOCS = ['README.md', 'README.cn.md', 'paper/README.md', 'conformance/README.md']
  const ARTIFACT_AS_CLAIM = /一致性测试|一致性套件|conformance suite|两个独立实现|two independent implementations|往返性质|round-trip property/
  const PAPER_WORD = /论文|paper/i
  // the sentence is allowed when it says the artifact is engineering rather than the claim
  const NOT_A_CLAIM = /不是论文|不作为论文|不属于论文|不是 A2|不是论文主张|not the paper|not the A2|engineering|工程侧|工程。/

  it.each(PAPER_DOCS)('%s never sells an engineering artifact as the paper claim', doc => {
    const bad = read(doc)
      .split('\n')
      .filter(l => PAPER_WORD.test(l) && ARTIFACT_AS_CLAIM.test(l) && !NOT_A_CLAIM.test(l))
    expect(bad).toEqual([])
  })

  it('paper/README.md names the three claims and cites the generated tables each one rests on', () => {
    const text = read('paper/README.md')
    // 2026-11-29: the claims are P1 decomposition / P2 capability gating / P3 priced tolerance.
    // The old C1/C2/C3 wording sold a format ranking the recorded runs do not support, so the
    // README has to name the new claims AND name the withdrawal, or a reader of the index will
    // pitch the paper at a claim it cannot defend.
    const claimLines = text.split('\n').filter(l => /^\|\s*\*{0,2}P[123]\b/.test(l))
    expect(claimLines.map(l => l.match(/\*\*?(P[123])/)?.[1])).toEqual(['P1', 'P2', 'P3'])
    expect(claimLines[0]).toContain('keyname-1b')
    expect(claimLines[1]).toContain('formats-by-scale')
    expect(claimLines[2]).toContain('ladder')
    expect(text).toMatch(/不主张/)
    expect(text).toMatch(/撤回/)
    // every table a claim cites must be a table the generator actually produces
    const TABLE_NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/
    for (const line of claimLines)
      for (const name of [...line.matchAll(/`([a-z0-9-]+)`/g)].map(m => m[1]!).filter(n => TABLE_NAME.test(n)))
        expect(pathExists('paper/README.md', `paper/tables/${name}.md`), `paper/README.md cites ${name} but paper/tables/${name}.md was never generated`).toBe(true)
    for (const p of [...text.matchAll(/`((?:bench|conformance|examples|cases|py)\/[^`\s，、]+)`/g)].map(m => m[1]))
      expect(pathExists('paper/README.md', p), `paper/README.md cites ${p}, which does not exist`).toBe(true)
  })
})
