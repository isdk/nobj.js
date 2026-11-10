// SPDX-License-Identifier: Apache-2.0
/**
 * Render-only dump of the MULTI-RECORD payloads: one dossier/record list per arm, plus how many
 * question/answer pairs each payload yields. Use it to check that a format's record separator is
 * what you think it is before paying for model calls.
 *
 * Run: npx tsx bench/model-read/dump-record-sets.mts
 */
import { bindQuestions, buildRecordSets, renderSet } from './corpus-near-miss-records.mts'
import { FORMATS } from './serialization-arms.mts'

for (const d of [1, 4]) {
  for (const f of FORMATS) {
    const rs = buildRecordSets(1, d, 2)[0]
    const t = renderSet(rs, f)
    console.log(`\n######## ${f} depth=${d} chars=${t.length} qa=${bindQuestions(rs, 'en').length}\n${t}`)
  }
}
