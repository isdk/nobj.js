// SPDX-License-Identifier: Apache-2.0
/**
 * Sanity gate for the paper: the YAML arms must be *legitimate YAML*, not strawmen. If a YAML arm
 * does not parse, every "the model failed on YAML" number derived from it is about our renderer.
 *
 * Run: npx tsx bench/model-read/yaml-validity-gate.mts
 */
import { load } from 'js-yaml'
import { buildItems } from './corpus-synthetic.mts'
import { render } from './serialization-arms.mts'

for (const d of [1, 3, 6]) {
  for (const f of ['yaml', 'yaml_hazard', 'yaml_ind4'] as const) {
    const t = render(buildItems(1, d)[0], f)
    try {
      const v = load(t)
      console.log(`depth=${d} ${f.padEnd(11)} YAML-1.2 parse: OK  top-level keys=${Object.keys(v ?? {}).length}`)
    } catch (e) {
      console.log(`depth=${d} ${f.padEnd(11)} YAML-1.2 parse: FAIL ${String((e as Error).message).split('\n')[0]}`)
    }
  }
}
