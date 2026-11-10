// SPDX-License-Identifier: Apache-2.0
// Convention probe v2: how conventional is a KEY NAME, measured objectively instead of by hand?
// Whole-document PPL failed (RESULTS.md section 6): 12 near-identical dossiers made PPL a measure
// of repetition. Fix: emit ONE-LINE facts with real, prior-consistent values (France -> Paris),
// so the model has seen every value and entity; only the key naming is unusual.
// Output: one file per key style, for llama-perplexity.
import { writeFileSync } from 'node:fs'
import { CS_ENTITIES, CS_FACTS, CS_PRIOR } from './corpus-commonsense-facts.mts'
import { CS_ABBREV, CS_CAMEL, CS_OPAQUE, CS_VERBOSE } from './corpus-commonsense-records.mts'

const MAPS: Record<string, Record<string, string>> = {
  snake: {}, display: {}, verbose: CS_VERBOSE, abbrev: CS_ABBREV, opaque: CS_OPAQUE, camel: CS_CAMEL,
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
for (const [style, map] of Object.entries(MAPS)) {
  const k = (key: string) => map[key] ?? (style === 'display' ? cap(key.replace(/_/g, ' ')) : key)
  const lines: string[] = []
  for (const ent of CS_ENTITIES) {
    lines.push(`${k('country')}: ${ent.en}`)
    for (const f of CS_FACTS) if (f.kind === 'short') lines.push(`${k(f.key)}: ${CS_PRIOR[f.key] ?? '-'}`)
  }
  writeFileSync(`/tmp/conv-${style}.txt`, lines.join('\n') + '\n')
  console.log(`/tmp/conv-${style}.txt ${lines.length} lines`)
}
