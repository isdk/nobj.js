// SPDX-License-Identifier: Apache-2.0
/**
 * Failure-case archaeology: which FACTS and which ANSWERS produce the format differences. Aggregate
 * accuracy cannot be improved; per-answer evidence can.
 *
 * Run: npx tsx bench/model-read/failure-cases.mts bench/model-read/out/*.jsonl
 *        [--block=protocol] [--arm=bind] [--a=nobj] [--b=yaml] [--corpus=synthetic|cs]
 *        [--exclude=note,...] [--show=12] [--rescore=1]
 */
import { buildRecordSets } from './corpus-near-miss-records.mts'
import { buildCS } from './corpus-commonsense-records.mts'
import { grade } from '../lib/answer-score.mts'
import { readRows } from '../lib/jsonl.mts'
import { flag, hasFlag, knownFlags, numFlag, positional } from '../lib/cli.mts'

interface Row {
  model: string
  arm: string
  block: string
  rep: number
  item: number
  depth: number
  format: string
  facts: number
  expected: string[]
  got: boolean[]
  raw: string
  correct: number
  error?: string
}

const files = positional()
const block = flag('block', 'protocol')
const fmtA = flag('a', 'nobj')
const fmtB = flag('b', 'yaml')
const corpus = flag('corpus', 'synthetic')
const wantArm = flag('arm', 'bind')
// e.g. --exclude=note: one long free-text field cannot be answered exactly without a judge, and if
// it stays in the pool it decides the ranking on its own.
const exclude = flag('exclude', '').split(',').filter(Boolean)
const SHOW = numFlag('show', 12)
// --rescore=1 recomputes hits from the stored raw text, so a scorer fix can be applied to an
// existing run without paying for the model again.
const RESCORE = hasFlag('rescore')
knownFlags(['block', 'a', 'b', 'arm', 'corpus', 'exclude', 'show', 'rescore'])

const rows: Row[] = []
for (const f of files) {
  for (const r of readRows<Row>(f)) {
    if (r.error || r.block !== block || r.arm !== wantArm) continue
    if (RESCORE && r.raw) r.got = grade(r.expected, r.raw).hits
    rows.push(r)
  }
}

if (!rows.length) {
  // An empty analysis is what a mistyped --arm/--block looks like, and empty tables are easy to
  // read as measurements. Say what the files actually contain instead.
  const arms = new Map<string, number>()
  const blocks = new Map<string, number>()
  for (const f of files) {
    for (const r of readRows<Row>(f)) {
      arms.set(String(r.arm), (arms.get(String(r.arm)) ?? 0) + 1)
      blocks.set(String(r.block), (blocks.get(String(r.block)) ?? 0) + 1)
    }
  }
  console.error(
    `no rows matched (arm=${wantArm}, block=${block})\n` +
      `  arms in these files:   ${[...arms].map(([k, n]) => `${k}(${n})`).join(' ')}\n` +
      `  blocks in these files: ${[...blocks].map(([k, n]) => `${k}(${n})`).join(' ')}\n` +
      '  a commonsense run is graded with: --arm=cs --corpus=cs --rescore=1 --exclude=note',
  )
  process.exit(1)
}

/** leaf order for (item, depth) — must match collect.mts's payload construction */
function keysFor(item: number, depth: number, nFacts: number): string[] {
  if (corpus === 'cs') return buildCS(item + 1, depth, 1, 'en')[item].questions.map(q => q.factKey)
  return buildRecordSets(item + 1, depth, 1, nFacts)[item].records[0].map(l => l.fact.key)
}

/** the answer line a model gave for question i (1-based `Q<n>:`), or null if there was none */
function answerLine(raw: string, i: number): string | null {
  const re = /^\s*(?:Q|q)?\s*(\d{1,2})\s*[:.：]\s*(.+)$/gm
  let m: RegExpExecArray | null
  while ((m = re.exec(raw))) if (Number(m[1]) - 1 === i) return m[2].trim()
  return null
}

const perFact = new Map<string, Map<string, { k: number; n: number }>>()
const byKey = new Map<string, Row>()
for (const r of rows) {
  const keys = keysFor(r.item, r.depth, r.facts)
  r.got.forEach((h, i) => {
    const fact = keys[i] ?? `#${i}`
    if (exclude.includes(fact)) return
    const m = perFact.get(fact) ?? new Map<string, { k: number; n: number }>()
    perFact.set(fact, m)
    const c = m.get(r.format) ?? { k: 0, n: 0 }
    m.set(r.format, c)
    c.n++
    c.k += h ? 1 : 0
  })
  byKey.set(`${r.format}|${r.item}|${r.depth}|${r.rep}`, r)
}

const formats = [...new Set(rows.map(r => r.format))].sort()

/** pooled accuracy with the excluded fields removed: the ranking is decided by that choice, so the
 *  script prints the choice next to the ranking. A format with no fields left is dropped, not
 *  ranked as 0 - a missing cell is not a measured zero. */
{
  const agg = new Map<string, { k: number; n: number }>()
  for (const r of rows) {
    const keys = keysFor(r.item, r.depth, r.facts)
    r.got.forEach((h, i) => {
      if (exclude.includes(keys[i])) return
      const c = agg.get(r.format) ?? { k: 0, n: 0 }
      agg.set(r.format, c)
      c.n++
      c.k += h ? 1 : 0
    })
  }
  const meanOf = (f: string) => {
    const c = agg.get(f)
    return c && c.n ? (100 * c.k) / c.n : Number.NaN
  }
  const ranked = formats.filter(f => !Number.isNaN(meanOf(f)))
  const rank = ranked.slice().sort((a, b) => meanOf(b) - meanOf(a))
  console.log(`\n######## pooled accuracy, exclude=[${exclude.join(',')}] — ranking is decided by this choice, so report it`)
  console.log(`${rank.map(f => `${f}=${meanOf(f).toFixed(1)}`).join('  ')}   (n per format = ${rank.length ? agg.get(rank[0])!.n : 0})`)
  const best = rank[0]
  if (!best) {
    console.log('  (no fields left to score after --exclude)')
  } else {
    // paired discordance vs the leader, on the reduced set
    for (const f of rank.slice(1)) {
      let bo = 0
      let co = 0
      for (const [key, a] of byKey) {
        const [fm, item, depth, rep] = key.split('|')
        if (fm !== best) continue
        const b = byKey.get(`${f}|${item}|${depth}|${rep}`)
        if (!b) continue
        const keys = keysFor(Number(item), Number(depth), a.facts)
        a.got.forEach((h, i) => {
          if (exclude.includes(keys[i])) return
          if (h && !b.got[i]) bo++
          else if (!h && b.got[i]) co++
        })
      }
      const n = bo + co
      const z = n ? (bo - co) / Math.sqrt(n) : null
      console.log(`  ${best} vs ${f}: leader-only=${bo} other-only=${co} z=${z === null ? '-' : z.toFixed(2)} ${z !== null && Math.abs(z) >= 1.96 ? 'p<0.05' : 'n.s.'}`)
    }
  }
}

const firstCell = rows.find(r => r.format === formats[0])
console.log(`\n######## per-fact accuracy (%) [block=${block}]  n per cell = ${formats.length && firstCell ? rows.filter(r => r.format === formats[0]).length * firstCell.facts : 0}`)
const table = [['fact', ...formats]]
const factsOrder = [...perFact.entries()].sort((a, b) => {
  const avg = (m: Map<string, { k: number; n: number }>) => [...m.values()].reduce((x, c) => x + c.k / c.n, 0) / m.size
  return avg(a[1]) - avg(b[1])
})
for (const [fact, m] of factsOrder) {
  table.push([fact, ...formats.map(f => {
    const c = m.get(f)
    return c ? (100 * c.k / c.n).toFixed(0) : '-'
  })])
}
const w = table[0].map((_, i) => Math.max(...table.map(r => String(r[i]).length)))
for (const r of table) console.log(r.map((c, i) => String(c).padEnd(w[i])).join(' | '))

/** rows of (fmtA, fmtB) that are the same payload, item, depth and replicate */
function pairsOf(): { a: Row; b: Row; item: string; depth: string; rep: string }[] {
  const out: { a: Row; b: Row; item: string; depth: string; rep: string }[] = []
  for (const [key, a] of byKey) {
    const [f, item, depth, rep] = key.split('|')
    if (f !== fmtA) continue
    const b = byKey.get(`${fmtB}|${item}|${depth}|${rep}`)
    if (b) out.push({ a, b, item, depth, rep })
  }
  return out
}

// discordant pairs between two formats, on identical payloads/questions
console.log(`\n######## discordant answers: ${fmtA} vs ${fmtB} (same payload, same question)`)
let pairs = 0
for (const { a, b, item, depth, rep } of pairsOf()) {
  const keys = keysFor(Number(item), Number(depth), a.facts)
  a.got.forEach((h, i) => {
    const hb = b.got[i]
    if (h === hb) return
    pairs++
    console.log(`  - item${item} d${depth} rep${rep} [${keys[i]}] gold=${JSON.stringify(a.expected[i])}`)
    console.log(`      ${fmtA}: ${h ? 'OK ' : 'BAD'} ${JSON.stringify(answerLine(a.raw, i) ?? '<no answer line>').slice(0, 160)}`)
    console.log(`      ${fmtB}: ${hb ? 'OK ' : 'BAD'} ${JSON.stringify(answerLine(b.raw, i) ?? '<no answer line>').slice(0, 160)}`)
  })
}
console.log(`  discordant answers: ${pairs}`)

// shared failure modes: questions that BOTH formats get wrong (the real improvement target)
console.log(`\n######## answers wrong in BOTH ${fmtA} and ${fmtB} (shared failure modes)`)
let shared = 0
const modeCount = new Map<string, number>()
for (const { a, b, item, depth } of pairsOf()) {
  const keys = keysFor(Number(item), Number(depth), a.facts)
  a.got.forEach((h, i) => {
    if (h || b.got[i]) return
    shared++
    const gold = a.expected[i]
    const given = answerLine(a.raw, i) ?? ''
    let mode = 'other'
    if (!given) mode = 'no answer line (format non-compliance or truncation)'
    else if (given.includes(gold)) mode = 'SCORER ARTIFACT: gold is inside the answer but normalization rejected it'
    else if (gold.split(/\s+/).length > 4 && given.split(/\s+/).length > 3) mode = 'paraphrased long text (note field) — judge-free exact match cannot pass'
    else if (new RegExp(`\\b${gold.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(given)) mode = 'gold present but with extra content'
    else if (/[A-Za-z]/.test(gold) && !/[A-Za-z]/.test(given)) mode = 'value replaced/omitted'
    else if (/^\d/.test(gold) && /\d/.test(given)) mode = 'wrong number (near-miss confusion?)'
    modeCount.set(mode, (modeCount.get(mode) ?? 0) + 1)
    if (shared <= SHOW) {
      console.log(`  - item${item} d${depth} [${keys[i]}] gold=${JSON.stringify(gold).slice(0, 90)}`)
      console.log(`      ${fmtA} said ${JSON.stringify(given).slice(0, 130)}   | ${mode}`)
    }
  })
}
console.log(`  shared failures: ${shared}`)
for (const [m, n] of [...modeCount.entries()].sort((a, b) => b[1] - a[1])) console.log(`    ${n}\t${m}`)
