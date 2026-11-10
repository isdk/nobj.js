// SPDX-License-Identifier: Apache-2.0
/**
 * Write-side report: apply every reader to every stored raw model reply and score at FIELD level.
 * Nothing is re-run — readers are pure functions over `raw`, so changing a reader or the scorer is a
 * re-grade, not a re-run of the model.
 *
 * Metrics (per corpus x writer arm x reader):
 *   recall%  fields recovered with the correct literal value
 *   sem%     also correct under the judge-free equivalence rule (forgives `no` -> `false`)
 *   byValue% value recovered under a RENAMED field (a value-keyed reader would still find it)
 *   wrong%   field present but value differs (silent coercion shows up HERE, not as a failure)
 *   miss%    field absent from the reader's value
 *   fail%    reader produced no value at all (row level)
 *   extra    fields the reader invented that are not in gold (fabrication by the reader)
 *   raw%     gold value appears somewhere in the text (upper bound for any reader)
 *
 * Run: npx tsx bench/model-write/report.mts bench/model-write/out/writer-1b.jsonl [...]
 *      --ref=<reader> (default json_strict) --show=N (print N misses per cell) --keyexact=1
 */
import { READERS } from './readers.mts'
import { gradeRows, type Row } from './field-score.mts'
import { mcNemar, wilsonStr } from '../lib/stats.mts'
import { readMany } from '../lib/jsonl.mts'
import { printTable } from '../lib/table.mts'
import { flag, hasFlag, knownFlags, numFlag, positional } from '../lib/cli.mts'

const files = positional()
const REF = flag('ref', 'json_strict')
const SHOW = numFlag('show', 0)
/**
 * Field identity: the model is never told the exact key spelling, so `Capital`, `capital`,
 * `official_language` and `officialLanguage` all denote the same field. Identity is decided on a
 * NORMALIZED key (case-folded, separators dropped) by the scorer; `--keyexact=1` switches back to
 * byte-exact keys. The gap between the two is itself a result: how many outputs rename a field vs
 * lose it.
 */
const KEYEXACT = hasFlag('keyexact')
knownFlags(['ref', 'show', 'keyexact'])

async function main() {
  const rows = readMany<Row>(files)
  if (!rows.length) throw new Error(`no rows read from: ${files.join(' ') || '(no input file given)'}`)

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
      const paired = rn === REF
        ? '(reference)'
        : (() => {
            const x = mcNemar(c.hitVector, refVec)
            return `${x.b_only}/${x.c_only} z=${x.z === null ? '-' : x.z.toFixed(2)} ${x.note}`
          })()
      body.push([
        rn,
        wilsonStr(c.hit, c.fields),
        pct(c.sem, c.fields).toFixed(1),
        pct(c.byValue, c.fields).toFixed(1),
        pct(c.wrong, c.fields).toFixed(1),
        pct(c.missing, c.fields).toFixed(1),
        pct(c.rowfail, c.rows).toFixed(1),
        String(c.extra),
        paired,
      ])
    }
    console.log(printTable([head, ...body]))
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

void main().catch(e => {
  console.error(e instanceof Error ? e.message : e)
  process.exit(1)
})
