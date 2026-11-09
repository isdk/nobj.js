// SPDX-License-Identifier: Apache-2.0
import { bindQuestions, buildRecordSets, renderSet } from './records'
import { FORMATS } from './render'
import { grade } from './score'
for (const d of [1, 4]) for (const f of FORMATS) {
  const rs = buildRecordSets(1, d, 2)[0]
  const t = renderSet(rs, f)
  console.log(`\n######## ${f} depth=${d} chars=${t.length} qa=${bindQuestions(rs, 'en').length}\n${t}`)
}
