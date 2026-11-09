// SPDX-License-Identifier: Apache-2.0
// Writer-side grading: apply every reader to every stored raw output, score at FIELD level.
// Nothing is re-run: readers are pure functions over `raw`, so a reader change is a re-grade.
//
// Metrics (per corpus x writer arm x reader):
//   recall%  fields recovered with the correct literal value
//   wrong%   field present but value differs (silent coercion shows up HERE, not as a failure)
//   miss%    field absent from the reader's value
//   fail%    reader produced no value at all (row level)
//   extra%   fields the reader invented that are not in gold (fabrication by the reader)
//   raw%     gold value appears somewhere in the text (upper bound for any reader)
// recall% and recall%sem differ when a reader coerces a value that is "equivalent" but not literal
// (`no` -> `false`); the strict column is the transcription contract, the sem column forgives it.

import { readFileSync } from 'node:fs'
import { READERS } from './readers.ts'
import { gradeRows, type Row } from './grade-lib.ts'
import { isCorrect } from '../nobj-stringify/score.ts'
import { mcNemar, wilsonStr } from '../nobj-stringify/stats.ts'

const arg = (n: string, d?: string) => {
  const eq = process.argv.find(a => a.startsWith(`--${n}=`))
  if (eq) return eq.slice(n.length + 3)
  const i = process.argv.indexOf(`--${n}`)
  return i >= 0 ? process.argv[i + 1] : d
}
const files = process.argv.slice(2).filter(a => !a.startsWith('--'))
const REF = arg('ref', 'json_strict')
const SHOW = Number(arg('show', '0'))

/**
 * Field identity: the model is never told the exact key spelling, so `Capital`, `capital`,
 * `official_language` and `officialLanguage` all denote the same field. Identity is therefore
 * decided on a NORMALIZED key (case-folded, separators dropped). `--keyexact=1` switches back to
 * byte-exact keys; the difference between the two is itself a result (how many outputs rename
 * fields vs lose them).
 */
const KEYEXACT = process.argv.includes('--keyexact=1')
const kmatch = (goldKey: string, readKey: string) => KEYEXACT ? goldKey === readKey : keyNorm(goldKey) === keyNorm(readKey)
const norm = (s: string) => s.replace(/^["'`]|["'`]$/g, '').trim().toLowerCase().replace(/\s+/g, ' ')
const litEq = (a: string, b: string) => norm(a) === norm(b)



async function main() {
  const rows: Row[] = []
  for (const f of files) for (const line of readFileSync(f, 'utf8').split('\n')) if (line.trim()) rows.push(JSON.parse(line))
  if (!rows.length) { console.error('no rows'); return }

  const { cells, rawPresence, misses } = await gradeRows(rows, READERS, { keyexact: KEYEXACT })
  const pct = (x: number, n: number) => (n ? (100 * x) / n : 0)
  const groups = [...new Set([...cells.keys()].map(k => k.split('|').slice(0, 2).join('|')))].sort()
  const readerNames = READERS.map(r => r.name)

  for (const g of groups) {
    const [corpus, arm] = g.split('|')
    const first = cells.get(`${g}|${readerNames[0]}`)
    console.log(`\n=== corpus=${corpus}  writer arm=${arm}  (rows=${first?.rows}) ===`)
    const head = ['reader', 'recall% [95%CI]', 'sem%', 'byValue%', 'wrong%', 'miss%', 'fail%', 'extra', `vs ${REF}`]
    const body: string[][] = []
    const refVec = cells.get(`${g}|${REF}`)?.hitVector ?? []
    for (const rn of readerNames) {
      const c = cells.get(`${g}|${rn}`)
      if (!c) continue
      const m = rn === REF ? '(reference)' : (() => { const x = mcNemar(c.hitVector, refVec); return `${x.b_only}/${x.c_only} z=${x.z === null ? '-' : x.z.toFixed(2)} ${x.note}` })()
      body.push([rn, wilsonStr(c.hit, c.fields), pct(c.sem, c.fields).toFixed(1), pct(c.byValue, c.fields).toFixed(1),
        pct(c.wrong, c.fields).toFixed(1), pct(c.missing, c.fields).toFixed(1), pct(c.rowfail, c.rows).toFixed(1), String(c.extra), m])
    }
    const w = head.map((h, i) => Math.max(h.length, ...body.map(r => r[i].length)))
    console.log(head.map((h, i) => h.padEnd(w[i])).join(' | '))
    for (const r of body) console.log(r.map((c, i) => c.padEnd(w[i])).join(' | '))
    const rv = rawPresence.get(g) ?? []
    console.log(`raw presence (upper bound for any reader): ${pct(rv.filter(Boolean).length, rv.length).toFixed(1)}% over ${rv.length} fields`)
  }

  if (SHOW > 0) {
    console.log(`\n=== first ${SHOW} non-hit cases per reader ===`)
    const per = new Map<string, number>()
    for (const c of misses) {
      const id = `${c.cell}|${c.reader}`
      const n = per.get(id) ?? 0
      if (n >= SHOW) continue
      per.set(id, n + 1)
      console.log(`  ${id}  ${c.task}  ${c.key}: want=${JSON.stringify(c.want)} got=${JSON.stringify(c.got)}`)
    }
  }
}

void main()
