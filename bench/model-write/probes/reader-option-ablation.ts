// SPDX-License-Identifier: Apache-2.0
/**
 * Option ablation on recorded model output (ISSUES I-21 follow-up).
 *
 * Turning the whole `core-0.1` profile on lifted writer-side recall from 387.5 to 506.3 summed over
 * the 8 cells - higher than the production `full` profile. The sign is surprising, so it is
 * decomposed: each tolerance switch is turned off ONE AT A TIME on `full`, over the same recorded
 * output, with the same scorer (`grade-lib.ts`). Nothing here changes the library.
 *
 * Run: npx tsx bench/model-write/probes/reader-option-ablation.ts bench/model-write/out/writer-1b.jsonl
 */
import { readFileSync } from 'node:fs'
import { flattenKeys, nobjParse, type Reader, type ReaderCtx } from '../readers.ts'
import { gradeRows, recallPct, type Row } from '../field-score.ts'

const file = process.argv[2] ?? 'bench/model-write/out/writer-1b.jsonl'
const rows: Row[] = readFileSync(file, 'utf-8').split('\n').filter(Boolean).map(l => JSON.parse(l))

const VARIANTS: Array<[string, Record<string, unknown>]> = [
  ['full (production default)', {}],
  ['pseudoJson off', { pseudoJson: 'off' }],
  ['fences off', { fences: 'off' }],
  ['emphasis keep', { emphasis: 'keep' }],
  ['keyNames literal', { keyNames: 'literal' }],
  ['boundaries any-field-line', { boundaries: 'any-field-line' }],
  ['core-0.1 (all tolerances off)', { profile: 'core-0.1' }],
]

const results: Array<{ label: string; cells: Map<string, { cell: string; hit: number; fields: number; wrong: number; extra: number }>; total: number }> = []
const NObjParseNext = await nobjParse()
for (const [label, opts] of VARIANTS) {
  const reader: Reader[] = [{
    name: 'probe',
    read: async (text: string, ctx: ReaderCtx) => {
      const v = await NObjParseNext(text, ctx.schema, { profile: 'full', ...opts })
      const map = v && typeof v === 'object' ? flattenKeys(v) : undefined
      return map && Object.keys(map).length ? { map } : { error: 'reader produced no fields' }
    },
  }]
  const { cells } = await gradeRows(rows, reader)
  const list = [...cells.values()]
  results.push({ label, cells, total: Math.round(list.reduce((s, c) => s + recallPct(c as never), 0) * 10) / 10 })
}

const base = results[0]
console.log(`rows: ${rows.length} (same recorded model output for every variant, one scorer)`)
// Numbers below depend on a third-party repair library, so the dependency identity is printed with
// them: a fix inside that library can flip a conclusion (ISSUES I-22 did exactly that).
{
  const { createRequire } = await import('node:module')
  const req = createRequire(new URL('../../package.json', import.meta.url))
  const { readFileSync, statSync } = await import('node:fs')
  const { join, dirname } = await import('node:path')
  // package.json is not in the library's "exports" map, so reach it by path from the resolved entry.
  const entry = req.resolve('@isdk/json-repair')
  const pkg = JSON.parse(readFileSync(join(dirname(dirname(entry)), 'package.json'), 'utf-8'))
  console.log(`dependency: @isdk/json-repair ${pkg.version}, entry mtime ${statSync(entry).mtime.toISOString()}`)
}
console.log('\n| variant | recall sum (8 cells) | vs full default |')
console.log('|---|---|---|')
for (const r of results)
  console.log(`| ${r.label} | ${r.total} | ${(r.total - base.total >= 0 ? '+' : '') + Math.round((r.total - base.total) * 10) / 10} |`)

console.log('\nper-cell recall%:')
const cellIds = [...base.cells.keys()].map(k => k.split('|').slice(0, 2).join('|'))
console.log('| cell | ' + results.map(r => r.label).join(' | ') + ' |')
console.log('|---|' + results.map(() => '---').join('|') + '|')
for (const cid of [...new Set(cellIds)]) {
  const row = results.map(r => {
    const c = r.cells.get(`${cid}|probe`)
    return c ? recallPct(c as never).toFixed(1) : '-'
  })
  console.log(`| ${cid} | ${row.join(' | ')} |`)
}
