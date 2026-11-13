// SPDX-License-Identifier: Apache-2.0
/**
 * Merge the conformance results of every implementation into the engineering report:
 *
 *   pnpm conformance:all     # ref + py + this report
 *   pnpm conformance:report  # merge only: conformance/REPORT.md / REPORT.json
 *
 * Exit codes: 0 clean · 1 integrity problem (nothing is written) · 2 divergences are listed.
 *
 * Why the checks below are as strict as they are — all three failure modes have actually
 * happened on this suite (ISSUES I-6, I-16, I-17, I-22):
 *
 *   - a summary column double-counting, so the row does not add up to the corpus (I-6:
 *     nobj-py's row summed to 220 out of 147, and the README restated it);
 *   - a runner failing quietly and leaving yesterday's results file in place, so the report
 *     reads as if it described the current source (I-16);
 *   - a case silently not run, so "0 divergences" quietly means "0 cases compared".
 *
 * The report keeps the three claims apart instead of printing one "zero divergences" line:
 * the engineering implementation covers every profile, the core-profile implementation covers the
 * core read side, and cross-implementation agreement only means something over the cases
 * both of them grade. The output carries no wall clock: it is committed, and a report that
 * churns in git diffs is a report nobody reads.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { type Case, OUT_DIR, SUITE, currentStamps, isGraded, isProbe, loadCases } from './corpus'

const HERE = typeof __dirname !== 'undefined' ? __dirname : import.meta.dirname!

export type Result = {
  id: string
  profile: string
  title: string
  kind?: string
  probe?: string | boolean | null
  match?: boolean
  expected?: any
  actual?: any
  error?: string
  skipped?: string
}

export type Run = {
  impl: string
  /** 'reference' = the engineering implementation; 'core' = an independent implementation of
   * the core profile, written from the profile text — spec evidence, not paper evidence */
  role?: string
  version?: string
  suite?: string
  profiles?: string[]
  kinds?: string[]
  /** an option value outside this table must be reported as skipped, never accepted and ignored */
  options_supported?: Record<string, unknown[]>
  read_only?: boolean
  /** how the envelope was produced: 'vitest', 'in-process', 'subprocess', a third-party tool name */
  via?: string
  stamps?: { corpus?: string; src?: string }
  deps?: Record<string, string>
  results: Result[]
  file?: string
}

export type ImplRow = { impl: string; role: string; pass: number; fail: number; ungraded: number; skipped: number; entries: number }

export type Report = {
  suite: string
  fingerprint: string
  cases: number
  gradedCases: number
  probeCases: number
  perImpl: ImplRow[]
  engineering: (ImplRow & { graded: number }) | null
  coreProfile: Array<ImplRow & { graded: number; skippedReasons: Record<string, number> }>
  crossImpl: { implementations: string[]; cases: number; divergences: any[] }
  singleEvidence: { graded: string[]; probes: string[]; ids: string[] }
  divergences: any[]
  /** probe cases where the implementations differ: a missing ruling, never a failure count */
  openDisagreements: any[]
}

const j = (v: any) => (v === undefined ? '—' : JSON.stringify(v))
const ran = (x: Result) => x.skipped === undefined
const actualKey = (x: Result) => JSON.stringify(x.actual ?? null)

export type Stamps = { corpus: string; src?: string }

export { currentStamps }

/** @returns integrity problems; empty means the input is trustworthy enough to merge. */
function checkIntegrity(runs: Run[], corpus: Case[], stamps: Stamps): string[] {
  const problems: string[] = []
  const known = new Set(corpus.map(c => c.id))
  for (const r of runs) {
    const at = r.file ?? r.impl
    if (!r.stamps?.corpus) {
      problems.push(`STALE: ${at} carries no corpus fingerprint - re-run its runner`)
    } else if (r.stamps.corpus !== stamps.corpus) {
      problems.push(`STALE: ${at} was produced against a different corpus (${r.stamps.corpus.slice(0, 12)}…, now ${stamps.corpus.slice(0, 12)}…) - re-run its runner`)
    }
    if (r.stamps?.src !== undefined && stamps.src !== undefined && r.stamps.src !== stamps.src)
      problems.push(`STALE: ${at} was produced against different sources (${r.stamps.src.slice(0, 12)}…, now ${stamps.src.slice(0, 12)}…) - re-run its runner`)
    if (r.suite !== SUITE)
      problems.push(`SUITE: ${at} declares suite '${r.suite ?? 'undefined'}', this runner is '${SUITE}'`)

    const seen = new Set<string>()
    for (const x of r.results) {
      if (seen.has(x.id))
        problems.push(`DUP: ${at} reports case '${x.id}' twice - its rows cannot be counted`)
      seen.add(x.id)
      if (!known.has(x.id))
        problems.push(`UNKNOWN: ${at} reports '${x.id}', which is not in the corpus`)
    }
    // A runner that drops a case is worse than a runner that skips it: skipping is a claim,
    // dropping is silence. Every case must appear as pass, fail, probe or skip.
    for (const c of corpus)
      if (!seen.has(c.id))
        problems.push(`MISSING: ${at} reported nothing for '${c.id}' (${c.profile}${isGraded(c) ? ', graded' : isProbe(c) ? ', probe' : ''})`)
  }
  return problems
}

function summarize(runs: Run[]): ImplRow[] {
  return runs.map(r => {
    // `skipped` and `ungraded` must be disjoint, or the row stops adding up to the corpus.
    const skipped = r.results.filter(x => !ran(x)).length
    const ungraded = r.results.filter(x => ran(x) && x.match === undefined).length
    return {
      impl: r.impl,
      role: r.role ?? 'implementation',
      pass: r.results.filter(x => x.match === true).length,
      fail: r.results.filter(x => x.match === false).length,
      ungraded,
      skipped,
      entries: r.results.length
    }
  })
}

/**
 * Cases every implementation ran and judged: the only set cross-implementation agreement can be
 * claimed over. Probes are excluded on purpose — two implementations disagreeing about something the
 * corpus has no answer for is an open question, not a measurement of agreement.
 */
function intersection(runs: Run[], gradedIds: Set<string>): string[] {
  if (runs.length < 2)
    return []
  const per = new Map<string, Result[]>()
  for (const r of runs)
    for (const x of r.results) {
      if (!per.has(x.id))
        per.set(x.id, [])
      per.get(x.id)!.push(x)
    }
  return [...per.entries()]
    .filter(([id, xs]) => gradedIds.has(id) && xs.length === runs.length && xs.every(ran))
    .map(([id]) => id)
    .sort()
}

function findDivergences(runs: Run[], gradedIds: Set<string>): { divergences: any[]; openDisagreements: any[] } {
  const byId = new Map<string, Map<string, Result>>()
  for (const r of runs)
    for (const x of r.results) {
      if (!byId.has(x.id))
        byId.set(x.id, new Map())
      byId.get(x.id)!.set(r.impl, x)
    }
  const out: any[] = []
  const openOnes: any[] = []
  for (const id of [...byId.keys()].sort()) {
    const per = byId.get(id)!
    const fails = [...per.entries()].filter(([, x]) => x.match === false)
    const done = [...per.entries()].filter(([, x]) => ran(x))
    const implMismatch = new Set(done.map(([, x]) => actualKey(x))).size > 1
    if (!fails.length && !implMismatch)
      continue // a profile-coverage gap is not a divergence; it is counted as coverage
    const first = [...per.values()][0]
    const entry = {
      id,
      profile: first.profile,
      title: first.title,
      kind: fails.length ? (implMismatch ? 'both' : 'vs-expectation') : implMismatch ? 'impl-vs-impl' : 'vs-expectation',
      expected: first.expected,
      impls: [...per.entries()].map(([impl, x]) => ({
        impl,
        actual: ran(x) ? JSON.stringify(x.actual ?? null) : `skipped (${x.skipped})`,
        error: x.error
      }))
    }
    // an unadjudicated probe the implementations disagree on: the corpus is asking for a ruling.
    // Kept out of `divergences` so it neither inflates the failure count nor changes the exit code.
    if (!fails.length && implMismatch && !gradedIds.has(id)) {
      entry.kind = 'open-probe'
      openOnes.push(entry)
    } else {
      out.push(entry)
    }
  }
  return { divergences: out, openDisagreements: openOnes }
}

export function runReport(runs: Run[], corpus: Case[], stamps: Stamps = currentStamps()): {
  code: number
  problems: string[]
  report: Report | null
  markdown: string
  json: string
} {
  const problems = checkIntegrity(runs, corpus, stamps)
  if (problems.length || !runs.length)
    return { code: runs.length ? 1 : 1, problems, report: null, markdown: '', json: '' }

  const byId = new Map<string, Map<string, Result>>()
  for (const r of runs)
    for (const x of r.results) {
      if (!byId.has(x.id))
        byId.set(x.id, new Map())
      byId.get(x.id)!.set(r.impl, x)
    }

  const gradedIds = new Set(corpus.filter(isGraded).map(c => c.id))
  const perImpl = summarize(runs)
  const { divergences, openDisagreements } = findDivergences(runs, gradedIds)

  const reference = runs.find(r => r.role === 'reference') ?? runs.find(r => r.impl === 'nobj-ref') ?? runs[0]
  const rowOf = (impl: string) => perImpl.find(g => g.impl === impl)!
  const engineering = { ...rowOf(reference.impl), graded: reference.results.filter(x => x.match !== undefined).length }
  const coreProfile = runs
    .filter(r => r !== reference)
    .map(r => ({
      ...rowOf(r.impl),
      graded: r.results.filter(x => x.match !== undefined).length,
      skippedReasons: r.results
        .filter(x => !ran(x))
        .reduce<Record<string, number>>((acc, x) => ({ ...acc, [x.skipped!]: (acc[x.skipped!] ?? 0) + 1 }), {})
    }))

  const shared = intersection(runs, gradedIds)
  const crossImpl = {
    implementations: runs.map(r => r.impl),
    cases: shared.length,
    divergences: divergences.filter(d => shared.includes(d.id) && d.kind !== 'vs-expectation')
  }

  const graded: string[] = []
  const probes: string[] = []
  for (const c of corpus) {
    const per = byId.get(c.id)
    const n = per ? [...per.values()].filter(ran).length : 0
    if (n > 1)
      continue
    if (isGraded(c))
      graded.push(c.id)
    else if (isProbe(c))
      probes.push(c.id)
  }
  const singleEvidence = { graded, probes, ids: [...graded, ...probes] }

  const report: Report = {
    suite: SUITE,
    fingerprint: stamps.corpus,
    cases: corpus.length,
    gradedCases: corpus.filter(isGraded).length,
    probeCases: corpus.filter(isProbe).length,
    perImpl,
    engineering,
    coreProfile,
    crossImpl,
    singleEvidence,
    divergences,
    openDisagreements
  }

  const md: string[] = []
  md.push('# NObj conformance report (generated — do not edit)\n')
  md.push(
    `Suite \`${report.suite}\` · corpus fingerprint \`${report.fingerprint.slice(0, 16)}\` · ` +
      `${report.cases} cases (${report.gradedCases} graded, ${report.probeCases} unadjudicated)\n`
  )
  md.push('| implementation | role | graded pass | graded fail | ungraded | skipped |')
  md.push('|---|---|---|---|---|---|')
  for (const g of report.perImpl)
    md.push(`| ${g.impl} | ${g.role} | ${g.pass} | ${g.fail} | ${g.ungraded} | ${g.skipped} |`)
  md.push('')
  md.push(`Every row adds up: ${report.perImpl.map(g => `${g.impl} ${g.pass}+${g.fail}+${g.ungraded}+${g.skipped}=${g.entries}`).join(' · ')} = ${report.cases} cases.\n`)

  md.push('## Three claims, three denominators\n')
  if (report.engineering) {
    const e = report.engineering
    md.push(
      `- **engineering conformance** — \`${e.impl}\` (the implementation shipped in \`src/\`): ` +
        `${e.pass}/${e.graded} graded cases pass, over every profile.`
    )
  }
  for (const p of report.coreProfile) {
    const reasons = Object.entries(p.skippedReasons)
      .map(([why, n]) => `${n} × ${why}`)
      .join(', ')
    md.push(
      `- **core-profile independence** — \`${p.impl}\` (independent implementation of \`core-0.1\`, ` +
        `written from the profile text, not from the reference source): ` +
        `${p.pass}/${p.graded} graded cases pass. Not covered: ${p.skipped}${reasons ? ` (${reasons})` : ''}.`
    )
  }
  const pct = report.gradedCases ? Math.round((100 * report.crossImpl.cases) / report.gradedCases) : 0
  md.push(
    `- **cross-implementation agreement** — \`${report.crossImpl.implementations.join('\` vs \`')}\` over the ` +
      `${report.crossImpl.cases} cases both grade: ${report.crossImpl.divergences.length} divergence(s)` +
      `${report.openDisagreements.length ? ` + ${report.openDisagreements.length} open probe disagreement(s)` : ''}. ` +
      `That set is ${pct}% of the ${report.gradedCases} graded cases; the rest has single-implementation evidence only.`
  )
  md.push('')
  if (report.singleEvidence.ids.length)
    md.push(
      `Single-implementation evidence: ${report.singleEvidence.graded.length} graded case(s), ` +
        `${report.singleEvidence.probes.length} unadjudicated case(s): ` +
        `\`${report.singleEvidence.ids.slice(0, 12).join('`, `')}\`${report.singleEvidence.ids.length > 12 ? ', …' : ''}\n`
    )

  if (!divergences.length) {
    md.push('**No divergences.**\n')
  } else {
    md.push(`## Divergences (${divergences.length})\n`)
    for (const d of divergences) {
      md.push(`### ${d.id} — ${d.title}`)
      md.push(`- profile: \`${d.profile}\` · kind: ${d.kind}`)
      if (d.expected !== undefined)
        md.push(`- expected: \`${j(d.expected)}\``)
      for (const a of d.impls)
        md.push(`- ${a.impl}: \`${a.actual}\`${a.error ? ` · error: ${a.error}` : ''}`)
      md.push('')
    }
  }

  if (openDisagreements.length) {
    md.push(`## Open disagreements (${openDisagreements.length}) — unadjudicated, not failures\n`)
    md.push('The corpus has no expected value for these cases, so the two implementations answering')
    md.push('differently is a missing ruling, not a regression. Adjudicate them (ISSUES.md /')
    md.push('OPEN-QUESTIONS.md), then move them into the graded set.\n')
    for (const d of openDisagreements) {
      md.push(`### ${d.id} — ${d.title}`)
      md.push(`- profile: \`${d.profile}\``)
      for (const a of d.impls)
        md.push(`- ${a.impl}: \`${a.actual}\`${a.error ? ` · error: ${a.error}` : ''}`)
      md.push('')
    }
  }

  const markdown = md.join('\n') + '\n'
  return {
    code: divergences.length ? 2 : 0,
    problems: [],
    report,
    markdown,
    json: JSON.stringify(report, null, 2) + '\n'
  }
}

function loadRuns(): Run[] {
  // run logs are regenerable outputs, so they live in a git-ignored directory next to the corpus
  if (!existsSync(OUT_DIR)) return []
  return readdirSync(OUT_DIR)
    .filter(f => /^results-.*\.json$/.test(f))
    .sort()
    .map(f => ({ ...JSON.parse(readFileSync(join(OUT_DIR, f), 'utf-8')) as Run, file: f }))
}

export function main(): number {
  const corpus = loadCases()
  const runs = loadRuns()
  if (!runs.length) {
    console.error(`no results-*.json in ${OUT_DIR}; run pnpm conformance:ref and conformance:py first`)
    return 1
  }
  const out = runReport(runs, corpus)
  if (out.problems.length) {
    for (const p of out.problems) console.error(p)
    console.error('no report written - the results above are not trustworthy')
    return 1
  }
  writeFileSync(join(HERE, 'REPORT.md'), out.markdown)
  writeFileSync(join(HERE, 'REPORT.json'), out.json)
  console.log(out.markdown)
  console.log(`wrote REPORT.md / REPORT.json — ${out.report!.divergences.length} divergence(s)`)
  return out.code
}

const invokedDirectly = process.argv[1] !== undefined && fileURLToPath(import.meta.url) === process.argv[1]
if (invokedDirectly)
  process.exit(main())
