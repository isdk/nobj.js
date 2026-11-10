// SPDX-License-Identifier: Apache-2.0
/**
 * P5 - the pseudo-JSON path types values BEFORE NObj's schema layer ever sees them.
 *
 * `jsonRepairOptionsOf` maps two switches today. The two unmapped ones (`coerceTypes`,
 * `additionalProperties`) decide whether json-repair converts `no` -> false and `0644` -> a number.
 * If it does, the scalar hazards the writer bench exists to measure (ISSUES F6) are decided by the
 * repair library instead of by the schema, and NObj's "schema declares the type, so text is kept"
 * guarantee is bypassed. This probe measures that on recorded model output: no GPU needed.
 *
 * Run: npx tsx bench/model-write/probes/json-channel-coercion.mts bench/model-write/out/writer-1b.jsonl
 */
import { jsonRepair } from '@isdk/json-repair'
import { jsonRepairOptionsOf, resolveOptions } from '../../../src/options.ts'
import { readRows } from '../../lib/jsonl.mts'

interface WriterRow {
  raw?: string
  gold?: Record<string, string>
}

const file = process.argv[2] ?? 'bench/model-write/out/writer-1b.jsonl'
const rows = readRows<WriterRow>(file)

const keyOf = (k: string) => k.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]/g, '')
/** Same body selection as the parser: fenced code block if present, otherwise the whole text. */
function bodyOf(raw: string): string | null {
  const m = raw.match(/```(?:json|yaml)?\s*([\s\S]*?)```/)
  if (m) return m[1].trim()
  const t = raw.trim()
  return t.startsWith('{') || t.startsWith('[') ? t : null
}

const VARIANTS: Array<[string, any]> = [
  ['mapped today (keyMatching, aggressive)', jsonRepairOptionsOf(resolveOptions())],
  ['+ coerceTypes:false', { ...jsonRepairOptionsOf(resolveOptions()), coerceTypes: false }],
  ['+ coerceTypes:true', { ...jsonRepairOptionsOf(resolveOptions()), coerceTypes: true }],
  ['+ additionalProperties:remove', { ...jsonRepairOptionsOf(resolveOptions()), additionalProperties: 'remove' }],
  ['+ keyMatching:false', { ...jsonRepairOptionsOf(resolveOptions()), keyMatching: false }],
]

// The schema the grader builds: every gold label is declared `string` (writer protocol).
const scored = rows
  .map(r => ({ gold: r.gold ?? {}, body: bodyOf(r.raw ?? '') }))
  .filter((r): r is { gold: Record<string, string>; body: string } => r.body !== null)
console.log(`rows ${rows.length}; rows taking the JSON path (fenced or brace-initial): ${scored.length}`)

for (const [label, opts] of VARIANTS) {
  let exact = 0
  let total = 0
  let typeDamaged = 0
  let invented = 0
  const examples: string[] = []
  for (const { gold, body } of scored) {
    const schema = { type: 'object', properties: Object.fromEntries(Object.keys(gold).map(k => [k, { type: 'string' }])) }
    let out: any
    try { out = await jsonRepair(body, schema, opts) } catch { out = null }
    const flat = new Map<string, string>()
    if (out && typeof out === 'object') for (const [k, v] of Object.entries(out)) flat.set(keyOf(k), v === null || v === undefined ? '' : String(v))
    for (const [k, want] of Object.entries(gold)) {
      total++
      const got = flat.get(keyOf(k))
      if (got === want) exact++
      else if (got !== undefined && examples.length < 3) examples.push(`${k}: want ${JSON.stringify(want)} got ${JSON.stringify(got)}`)
      if (got !== undefined && got !== want && ['true', 'false', 'null'].includes(got.toLowerCase()) !== ['true', 'false', 'null'].includes(String(want).toLowerCase())) typeDamaged++
    }
    invented += [...flat.keys()].filter(k => !Object.keys(gold).some(g => keyOf(g) === k)).length
  }
  console.log(`${label.padEnd(40)} exact ${String(exact).padStart(3)}/${total} | type-damaged ${typeDamaged} | invented keys ${invented} | ${examples.join(' ; ')}`)
}
