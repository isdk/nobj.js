// SPDX-License-Identifier: Apache-2.0
// Sanity gate for the paper: the YAML arms must be *legitimate YAML*, not strawmen.
import { buildItems } from './corpus-synthetic'
import { render } from './serialization-arms'
import { load as loadYaml } from 'js-yaml'
const load = loadYaml
for (const d of [1, 3, 6]) for (const f of ['yaml', 'yaml_hazard'] as const) {
  const t = render(buildItems(1, d)[0], f)
  try {
    const v = load(t)
    console.log(`depth=${d} ${f.padEnd(11)} YAML-1.2 parse: OK  top-level keys=${Object.keys(v ?? {}).length}`)
  } catch (e: any) {
    console.log(`depth=${d} ${f.padEnd(11)} YAML-1.2 parse: FAIL ${String(e.message).split('\n')[0]}`)
  }
}
