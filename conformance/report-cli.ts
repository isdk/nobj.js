// SPDX-License-Identifier: Apache-2.0
/**
 * The report this repository commits is produced here, not by the suite package.
 *
 * Why the owner of the report is the engineering package: a report is evidence about the
 * implementations that were actually run, and only this repository runs both of them. The suite
 * package ships the generator and prints its own core-profile self-check, but writing a report from
 * one implementation would put a second, weaker "conformance report" where people look for the
 * cross-implementation one.
 *
 * Publication rule enforced here: **a committed report may not come from uncommitted code.** The
 * suite computes `citable` from the run stamps; this file is what refuses to persist it. A dirty
 * tree can still produce a report for the person who made it — into `.out/`, never onto the path
 * people quote.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  OUT_DIR as SUITE_OUT,
  type Report,
  type Run,
  loadCases,
  loadRuns,
  runReport,
} from '@isdk/nobj-conformance'
import { codeProvenance, type SerialisableProvenance } from './provenance'
import { currentStamps, implDeps } from './stamps'

// see stamps.ts: tsx runs these files as CommonJS, where `import.meta.dirname` is undefined
const HERE = typeof __dirname !== 'undefined' ? __dirname : import.meta.dirname!

export { HERE }
export const LOCAL_OUT = join(HERE, '.out')
export type Published = { written: string[]; refused: string | null }

/**
 * Decide where a report goes. `citable` non-empty means the committed paths are never touched:
 * a committed report is the artifact other people quote, and quoting a report whose implementation
 * was uncommitted is quoting an unreproducible number.
 */
export function publish(
  report: Report,
  markdown: string,
  json: string,
  opts: { allowDirty: boolean; committedDir?: string; outDir?: string }
): Published {
  const committedDir = opts.committedDir ?? HERE
  const mdPath = join(committedDir, 'REPORT.md')
  const jsonPath = join(committedDir, 'REPORT.json')
  if (!report.citable.length) {
    writeFileSync(mdPath, markdown)
    writeFileSync(jsonPath, json)
    return { written: [mdPath, jsonPath], refused: null }
  }
  if (!opts.allowDirty) return { written: [], refused: report.citable.join('; ') }
  const dir = opts.outDir ?? LOCAL_OUT
  mkdirSync(dir, { recursive: true })
  const md = join(dir, 'REPORT-dirty.md')
  const js = join(dir, 'REPORT-dirty.json')
  writeFileSync(md, markdown)
  writeFileSync(js, json)
  return { written: [md, js], refused: report.citable.join('; ') }
}

export type ReportEnv = {
  argv?: string[]
  committedDir?: string
  outDir?: string
  /** injectable so the publication rule can be tested without racing the run logs other tests write */
  runs?: Run[]
  provenance?: SerialisableProvenance
}

export function main(env: ReportEnv = {}): number {
  const argv = env.argv ?? process.argv.slice(2)
  const allowDirty = argv.includes('--allow-dirty=dev')
  const corpus = loadCases()
  const runs = env.runs ?? loadRuns([LOCAL_OUT, SUITE_OUT])
  if (!runs.length) {
    console.error(
      `no run logs in ${LOCAL_OUT} or ${SUITE_OUT}; run pnpm conformance:ref and pnpm conformance:py first`
    )
    return 1
  }
  const prov = env.provenance ?? codeProvenance({ scorer: ['conformance'] })
  const stamps = {
    ...currentStamps(),
    commit: prov.commit,
    dirtyPaths: prov.dirtyPaths,
    generator: { commit: prov.suite.commit, sha: prov.suite.sha, dirtyPaths: prov.suite.dirtyPaths },
  }
  const out = runReport(runs, corpus, stamps)
  if (out.problems.length) {
    for (const p of out.problems) console.error(p)
    console.error('no report written — the results above are not trustworthy')
    return 1
  }
  const moved = publish(out.report!, out.markdown, out.json, {
    allowDirty,
    committedDir: env.committedDir,
    outDir: env.outDir,
  })
  console.log(out.markdown)
  if (moved.refused) {
    console.error(`REFUSED (not citable): ${moved.refused}`)
    console.error(
      moved.written.length
        ? `the report was written to ${moved.written.join(' and ')} as an exploratory artifact — it is not a committed report and must not be quoted`
        : 'no report written: commit the implementation (and the criteria package), then re-run'
    )
    console.error('`--allow-dirty=dev` writes the same numbers into .out/ for local digging only.')
    return 1
  }
  const deps = implDeps()
  console.log(
    `wrote ${moved.written.map((p) => (existsSync(p) ? p.replace(`${HERE}/`, '') : p)).join(' / ')} — ` +
      `${out.report!.divergences.length} divergence(s)` +
      ` · commit ${prov.commit} · deps ${Object.entries(deps)
        .map(([k, v]) => `${k}@${v}`)
        .join(', ')}`
  )
  return out.code
}

if (process.argv[1] !== undefined && fileURLToPath(import.meta.url) === process.argv[1]) process.exit(main())
