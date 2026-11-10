// SPDX-License-Identifier: Apache-2.0
/**
 * Render-only dump: eyeball every treatment before spending model calls, and check by eye that the
 * arms differ the way README.md says they do. This is the cheap self-check that RESULTS.md bug #6
 * asks for ("a rendering hook must be injected at the entry point, and every arm gets one dump").
 *
 * Run: npx tsx bench/model-read/dump-arms.mts [1,3,6] [--cs]
 *      --cs renders the commonsense corpus (multi-record dossiers) instead of the synthetic payload.
 */
import { buildItems } from './corpus-synthetic.mts'
import { buildCS, useCommonsenseKeyMaps } from './corpus-commonsense-records.mts'
import { renderSet as renderCS } from './record-set-arms-commonsense.mts'
import { FORMATS, render } from './serialization-arms.mts'
import { hasFlag, knownFlags, positional } from '../lib/cli.mts'

knownFlags(['cs'])
if (hasFlag('cs')) useCommonsenseKeyMaps()

const spec = positional()[0] ?? '1,3,6'
const depths = spec.split(',').map(Number)
for (const d of depths) {
  if (!Number.isInteger(d) || d < 1) throw new Error(`depths must be positive integers, got ${JSON.stringify(spec)}`)
}

for (const d of depths) {
  for (const f of FORMATS) {
    if (hasFlag('cs')) {
      const cs = buildCS(1, d, 2, 'en')[0]
      const text = renderCS(cs, f, 'en')
      console.log(`\n######## ${f}  depth=${d}  chars=${text.length}  facts=${cs.records[0].length}`)
      console.log(text)
    } else {
      const it = buildItems(1, d)[0]
      const text = render(it, f)
      console.log(`\n######## ${f}  depth=${d}  chars=${text.length}  facts=${it.leaves.length}`)
      console.log(text)
    }
  }
}
