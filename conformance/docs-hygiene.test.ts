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
 *   1. a documented command must exist in package.json,
 *   2. a documented path must exist on disk,
 *   3. the READMEs carry no hand-copied conformance counts — they point at the generated report,
 *   4. the ledgers (ISSUES / OPEN-QUESTIONS) may keep numbers, but only stamped as a time slice,
 *   5. `pnpm conformance:stats` and the committed report agree with each other.
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PKG_ROOT } from './corpus'
import { corpusStats } from './stats'

const DOCS = [
  'README.md',
  'README.cn.md',
  'CONTRIBUTING.cn.md',
  'paper/README.md',
  'examples/nobj/README.md',
  'bench/tolerance/README.md',
  'conformance/README.md',
  'conformance/OPEN-QUESTIONS.md',
  'conformance/ISSUES.md'
]

const LEDGERS = ['conformance/ISSUES.md', 'conformance/OPEN-QUESTIONS.md']
// Instructions must resolve; records may name things that are gone — that is what a ledger is for.
// A ledger entry is only allowed to mention a dead command/path when the same line says so.
const DEAD = /不存在|尚未|已删|删掉|删除|曾经|当时|之前|已废弃|失效|解析不到|已改名|历史|dead/
const READMES = ['README.md', 'README.cn.md']

const read = (file: string) => readFileSync(join(PKG_ROOT, file), 'utf-8')
const scripts = Object.keys((JSON.parse(read('package.json')) as { scripts: Record<string, string> }).scripts)

/** pnpm's own subcommands and node tooling — not this package's scripts */
const PNPM_BUILTIN = new Set([
  'add', 'dlx', 'exec', 'i', 'install', 'link', 'list', 'pack', 'patch', 'prune', 'remove', 'rebuild',
  'run', 'test', 'uninstall', 'unlink', 'up', 'update', 'why', 'workspace', 'workspaces', 'tsx', 'vitest',
  'eslint', 'prettier', 'tsc', 'commit-and-tag-version', 'clean'
])

describe('documented commands', () => {
  it('every `pnpm <script>` in the docs is a real script of this package', () => {
    const dead: string[] = []
    for (const doc of DOCS) {
      for (const line of read(doc).split('\n')) {
        for (const m of line.matchAll(/\bpnpm\s+(?:--\S+\s+)*(?:run\s+)?([a-z][a-z0-9:_-]*)/g)) {
          const name = m[1]
          if (PNPM_BUILTIN.has(name) || scripts.includes(name)) continue
          if (LEDGERS.includes(doc) && DEAD.test(line)) continue
          dead.push(`${doc}: pnpm ${name}`)
        }
      }
    }
    expect(dead).toEqual([])
  })

  it('the documented entry point is the one that runs everything', () => {
    // the README must show a command that actually ends in a report, otherwise readers run
    // `conformance:ref` and think they saw the cross-implementation result
    expect(read('README.md')).toMatch(/pnpm (?:run )?conformance(?!:ref)/)
  })
})

const PATH_REF = /`((?:\.{1,2}\/|src\/|conformance\/|examples\/|bench\/|packages\/|programable-prompt-engine\/|docs\/|wiki\/|paper\/|test\/)[A-Za-z0-9_.\/-]*\.(?:md|ts|py|json|mjs|cjs))`/g

describe('documented paths', () => {
  it('resolve to a file that exists', () => {
    const missing: string[] = []
    for (const doc of DOCS) {
      const base = dirname(join(PKG_ROOT, doc))
      for (const line of read(doc).split('\n')) {
        for (const m of line.matchAll(PATH_REF)) {
          const p = m[1]
          const ok = [p, join(base, p), resolve(PKG_ROOT, '..', p), resolve(PKG_ROOT, '..', '..', p)].some(existsSync)
          // A path that is explicitly described as absent is a statement, not a broken reference —
          // that holds for planned files in an instructional doc just as it does in a ledger.
          if (!ok && !DEAD.test(line)) missing.push(`${doc}: ${p}`)
        }
      }
    }
    expect(missing).toEqual([])
  })
})

describe('the docs do not copy conformance numbers', () => {
  // A count next to a conformance noun is a copy of the report, and the report regenerates on every
  // corpus change. `pnpm conformance:stats` is where a number is allowed to live. A doc may still
  // cite an old number to explain how it went stale — then the same line has to say it is old.
  const COUNT = /(\d{2,4})\s*(cases|条用例|条|probes?\b|探针|graded|判定|passed|files\b|touch CJK|含 CJK)/
  const CONFORM = /conformance|一致性|round-?trip|往返|REPORT\.md|core-0\.1|语料/i

  // the ledgers are the exception: stating measured numbers is their job, and the rule that keeps
  // them honest is the per-entry date stamp (checked below)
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
})

describe('the ledgers stamp the numbers they keep', () => {
  // History must not be rewritten, but it must not read like the present either. The ledgers state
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

describe('stats and the committed report agree', () => {
  const s = corpusStats()
  const report = JSON.parse(read('conformance/REPORT.json')) as { cases: number; gradedCases: number; probeCases: number }

  it('same corpus, same counts', () => {
    expect(s.cases).toBe(report.cases)
    expect(s.graded).toBe(report.gradedCases)
    expect(s.probes).toBe(report.probeCases)
  })

  it('per-file counts add up to the corpus', () => {
    expect(s.perFile.reduce((a, f) => a + f.cases, 0)).toBe(s.cases)
    expect(s.probes).toBe(s.perFile.reduce((a, f) => a + f.probes, 0))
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

  it('paper/README.md names the three claims and cites the evidence each one rests on', () => {
    const text = read('paper/README.md')
    const claimLines = text.split('\n').filter(l => /^\|\s*\*{0,2}C[123]\b/.test(l))
    expect(claimLines.map(l => l.match(/\*\*?(C[123])/)?.[1])).toEqual(['C1', 'C2', 'C3'])
    // C1 is read-side comprehension; C2/C3 are the tolerance ladder — and those paths must exist
    expect(claimLines[0]).toContain('bench/model-read')
    expect(claimLines[1]).toContain('bench/tolerance')
    expect(claimLines[2]).toContain('bench/tolerance')
    for (const p of [...text.matchAll(/`((?:bench|conformance|examples)\/[^`\s，、]+)`/g)].map(m => m[1]))
      expect(existsSync(join(PKG_ROOT, p)), `paper/README.md cites ${p}, which does not exist`).toBe(true)
  })
})
