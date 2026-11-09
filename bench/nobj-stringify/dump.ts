// SPDX-License-Identifier: Apache-2.0
// render-only dump: eyeball the treatments before spending model calls
import { buildItems } from './payloads'
import { FORMATS, render } from './render'
const depths = (process.argv[2] ?? '1,3,6').split(',').map(Number)
for (const d of depths) for (const f of FORMATS) {
  const it = buildItems(1, d)[0]
  const t = render(it, f)
  console.log(`\n######## ${f}  depth=${d}  chars=${t.length}  facts=${it.leaves.length}`)
  console.log(t)
}
