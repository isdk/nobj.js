// SPDX-License-Identifier: Apache-2.0
/**
 * The report this repository commits is produced here, not by the suite package.
 *
 * Why the owner of the report is the engineering package: a report is evidence about the
 * implementations that were actually run, and only this repository runs both of them. The suite
 * package ships the generator and prints its own core-profile self-check, but writing a report from
 * one implementation would put a second, weaker "conformance report" where people look for the
 * cross-implementation one.
 */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { OUT_DIR as SUITE_OUT, loadCases, loadRuns, runReport } from '@isdk/nobj-conformance'
import { currentStamps, implDeps } from './stamps'

// see stamps.ts: tsx runs these files as CommonJS, where `import.meta.dirname` is undefined
const HERE = typeof __dirname !== 'undefined' ? __dirname : import.meta.dirname!

export { HERE }
export const LOCAL_OUT = join(HERE, '.out')

export function main(): number {
  const corpus = loadCases()
  const runs = loadRuns([LOCAL_OUT, SUITE_OUT])
  if (!runs.length) {
    console.error(`no run logs in ${LOCAL_OUT} or ${SUITE_OUT}; run pnpm conformance:ref and pnpm conformance:py first`)
    return 1
  }
  const out = runReport(runs, corpus, currentStamps())
  if (out.problems.length) {
    for (const p of out.problems) console.error(p)
    console.error('no report written — the results above are not trustworthy')
    return 1
  }
  writeFileSync(join(HERE, 'REPORT.md'), out.markdown)
  writeFileSync(join(HERE, 'REPORT.json'), out.json)
  console.log(out.markdown)
  const deps = implDeps()
  console.log(`wrote REPORT.md / REPORT.json — ${out.report!.divergences.length} divergence(s)`
    + ` · deps ${Object.entries(deps).map(([k, v]) => `${k}@${v}`).join(', ')}`)
  return out.code
}

import { fileURLToPath } from 'node:url'

if (process.argv[1] !== undefined && fileURLToPath(import.meta.url) === process.argv[1])
  process.exit(main())
