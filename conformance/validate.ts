// SPDX-License-Identifier: Apache-2.0
/**
 * CLI over the corpus rules in corpus.ts. Local discipline, not a gate: the corpus is read by the
 * paper and by third-party runners, and a malformed case fails nobody — it just stops asserting.
 *
 *   pnpm conformance:validate
 */
import { validateCorpus } from './corpus'

const problems = validateCorpus()
if (problems.length === 0) {
  console.log('corpus OK')
  process.exit(0)
}
for (const p of problems) console.error(p)
console.error(`${problems.length} corpus problem(s)`)
process.exit(1)
