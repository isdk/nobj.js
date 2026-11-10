// SPDX-License-Identifier: Apache-2.0
import { bindQuestions, buildRecordSets, renderSet } from './corpus-near-miss-records'
import { FORMATS } from './serialization-arms'
import { grade } from '../lib/answer-score'
for (const d of [1, 4]) for (const f of FORMATS) {
  const rs = buildRecordSets(1, d, 2)[0]
  const t = renderSet(rs, f)
  console.log(`\n######## ${f} depth=${d} chars=${t.length} qa=${bindQuestions(rs, 'en').length}\n${t}`)
}
