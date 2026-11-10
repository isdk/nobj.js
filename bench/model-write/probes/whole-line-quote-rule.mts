// SPDX-License-Identifier: Apache-2.0
/**
 * ISSUES I-23 - what would tolerating a whole-line quote wrapper buy?
 *
 * Offline: take recorded model output, strip a matching quote pair from either end of a line
 * (the shape models produce when asked to "put the notice in quotes": `"Notice text: ..."`),
 * re-parse with the production reader, re-score. Nothing about the model changes, so the delta is
 * attributable to the one parser tolerance.
 *
 * Run: npx tsx bench/model-write/probes/whole-line-quote-rule.mts bench/model-write/out/quote-2b-v6.jsonl [...]
 */
import { nobjParse } from '../readers.mts'
import { readRows } from '../../lib/jsonl.mts'
import { positional } from '../../lib/cli.mts'

const collapse = (s: string) => s.replace(/\s+/g, ' ').trim()

/**
 * Candidate rule for I-23: strip a quote pair wrapping the whole line ONLY when what is inside has
 * a field shape (`lineLooksLikeField`, the same grammar the parser already uses). Without that gate
 * the rule also eats JSON lines (`"Capital": "Berlin"`) - measured 16/64 rows in the writer bench,
 * where the gateless version recovers nothing and can only break working lines.
 */
export async function unwrapLineQuotes(raw: string): Promise<string> {
  const { lineLooksLikeField } = await nobjModule()
  return raw.split('\n').map(l => {
    const m = l.match(/^(\s*)(["'])([\s\S]*?)\2(\s*)$/)
    if (!m) return l
    const [, indent, , inner, tail] = m
    if (inner.length < 4 || !lineLooksLikeField(inner)) return l
    return `${indent}${inner}${tail}`
  }).join('\n')
}

async function nobjModule() {
  const mod: any = await import('../../../dist/index.mjs')
  return mod
}

const NObjParseNext = await nobjParse()
const files = positional()
if (!files.length) {
  console.error('usage: whole-line-quote-rule.mts <rows.jsonl> [...]')
  process.exit(1)
}

interface Row {
  raw?: string
  gold?: Record<string, string> | string
}

for (const file of files) {
  const rows = readRows<Row>(file)
  const first = rows[0] ?? {}
  const labels = typeof first.gold === 'string' ? null : Object.keys(first.gold ?? {})
  const schema = labels
    ? { type: 'object', properties: Object.fromEntries(labels.map((k: string) => [k, { type: 'string' }])) }
    : { type: 'object', properties: { notice_text: { type: 'string', name: 'Notice text' } } }
  const goldOf = (r: Row): string =>
    labels ? String((r.gold as Record<string, string>)[labels.find((k: string) => /notice/i.test(k)) ?? labels[0]] ?? '') : String(r.gold ?? '')

  let before = 0
  let after = 0
  let touched = 0
  for (const r of rows) {
    const gold = goldOf(r)
    const flat = async (t: string) => {
      const v = await NObjParseNext(t, schema, { profile: 'full' })
      if (!v || typeof v !== 'object') return undefined
      const k = Object.keys(v).find(k => /notice/i.test(k))
      return k ? String((v as any)[k]) : undefined
    }
    const a = await flat(r.raw ?? '')
    const unw = await unwrapLineQuotes(r.raw ?? '')
    if (unw !== r.raw) touched++
    const b = await flat(unw)
    if (a !== undefined && collapse(a) === collapse(gold)) before++
    if (b !== undefined && collapse(b) === collapse(gold)) after++
  }
  const n = rows.length
  console.log(`${file}: rows ${n}, lines-with-outer-quote-pair ${touched} (${(100 * touched / n).toFixed(1)}%) | exact-field recovered: production ${before} -> with I-23 tolerance ${after} (${before ? (100 * (after - before) / before).toFixed(0) : '—'}% relative)`)
}
