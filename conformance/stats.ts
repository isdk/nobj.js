// SPDX-License-Identifier: Apache-2.0
/**
 * Corpus distribution on demand, so that documentation never has to carry a number.
 *
 *   pnpm conformance:stats
 *
 * Every count in the docs was once copied from here by hand and went stale (ISSUES I-27/I-29):
 * `conformance/README.md` said 11 generated cases while the file held 23, the README said
 * "76 core / 71 full" for a corpus that was 79/75, and "41 touch CJK text" never said what
 * touching CJK means. So the definition lives here, in code, and the docs point at this command.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { CASES_DIR, SUITE, caseFiles, corpusSha, isGraded, isProbe, loadCases, type Case } from './corpus'

export type Stats = {
  suite: string
  corpus: string
  cases: number
  graded: number
  probes: number
  profiles: Record<string, number>
  kinds: Record<string, number>
  cjkCases: number
  perFile: Array<{ file: string; cases: number; core: number; full: number; graded: number; probes: number }>
}

/**
 * A case "touches CJK" when any key or value it puts on screen contains a CJK Unified Ideograph
 * (U+4E00–U+9FFF): its input text, or a declared property name in the schema. Declared here
 * because a number without a definition is a number nobody can check.
 */
const CJK = /[\u4e00-\u9fff]/
function touchesCjk(c: Case): boolean {
  if (CJK.test(c.input ?? '') || CJK.test(JSON.stringify(c.value ?? ''))) return true
  const props = (c.schema as any)?.properties
  return !!props && Object.keys(props).some(k => CJK.test(k))
}

export function corpusStats(dir?: string): Stats {
  const cases = loadCases(dir)
  const profiles: Record<string, number> = {}
  const kinds: Record<string, number> = {}
  for (const c of cases) {
    profiles[c.profile] = (profiles[c.profile] ?? 0) + 1
    kinds[c.kind ?? 'parse'] = (kinds[c.kind ?? 'parse'] ?? 0) + 1
  }
  const perFile = caseFiles(dir).map(file => {
    const cs = (JSON.parse(readFileSync(join(dir ?? CASES_DIR, file), 'utf-8')) as { cases: Case[] }).cases
    return {
      file,
      cases: cs.length,
      core: cs.filter(c => c.profile === 'core-0.1').length,
      full: cs.filter(c => c.profile === 'full').length,
      graded: cs.filter(isGraded).length,
      probes: cs.filter(isProbe).length
    }
  })
  return {
    suite: SUITE,
    corpus: corpusSha(dir),
    cases: cases.length,
    graded: cases.filter(isGraded).length,
    probes: cases.filter(isProbe).length,
    profiles,
    kinds,
    cjkCases: cases.filter(touchesCjk).length,
    perFile
  }
}

if (process.argv[1] && process.argv[1].endsWith('stats.ts')) {
  const s = corpusStats()
  console.log(`suite ${s.suite} · corpus ${s.corpus.slice(0, 16)}`)
  console.log(`${s.cases} cases · ${s.graded} graded · ${s.probes} unadjudicated · ${s.cjkCases} touch CJK (see touchesCjk)`)
  console.log(`profiles: ${Object.entries(s.profiles).map(([k, v]) => `${k}=${v}`).join(' ')}`)
  console.log(`kinds: ${Object.entries(s.kinds).map(([k, v]) => `${k}=${v}`).join(' ')}`)
  for (const f of s.perFile)
    console.log(`  ${f.file.padEnd(34)} ${String(f.cases).padStart(3)}  (core ${f.core} / full ${f.full} · graded ${f.graded} · probes ${f.probes})`)
}
