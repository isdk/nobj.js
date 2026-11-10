// SPDX-License-Identifier: Apache-2.0
// Failure-case archaeology: which *facts* and which *answers* produce the format differences.
// Aggregate accuracy alone cannot be improved; per-answer evidence can.

import { readFileSync } from 'node:fs'
import { buildRecordSets } from './corpus-near-miss-records'
import { buildCS } from './corpus-commonsense-records'
import { FACTS } from './corpus-synthetic'
import { grade } from '../lib/answer-score'

interface Row {
  model: string; arm: string; block: string; rep: number; item: number; depth: number
  format: string; facts: number; expected: string[]; got: boolean[]; raw: string; correct: number
}

const files = process.argv.slice(2).filter(a => !a.startsWith('--'))
const opts = Object.fromEntries(process.argv.filter(a => a.startsWith('--')).map(a => [a.slice(2).split('=')[0], a.slice(2).split('=')[1] ?? '1']))
const block = opts.block ?? 'protocol'
const fmtA = opts.a ?? 'nobj'
const fmtB = opts.b ?? 'yaml'
const RESCORE = opts.rescore === '1'
const exclude = (opts.exclude ?? '').split(',').filter(Boolean) // e.g. --exclude=note  (long free-text field)

const rows: Row[] = []
// --rescore=1 recomputes hits from the stored raw text, so a scorer fix can be applied
// to an existing run without paying for the model again.

for (const f of files) for (const line of readFileSync(f, 'utf8').split('\n')) {
  if (!line.trim()) continue
  const r = JSON.parse(line)
  if (!r.error && r.block === block && (opts.arm ?? 'bind') === r.arm) rows.push(r)
}

/** leaf order for (item, depth) — must match run.ts's payload construction */
const corpus = (process.argv.find(a => a.startsWith('--corpus=')) ?? '--corpus=synthetic').split('=')[1]
function keysFor(item: number, depth: number, nFacts: number): string[] {
  if (corpus === 'cs') return buildCS(item + 1, depth, 1, 'en')[item].questions.map(q => q.factKey)
  return buildRecordSets(item + 1, depth, 1, nFacts)[item].records[0].map(l => l.fact.key)
}

const perFact = new Map<string, Map<string, { k: number; n: number }>>()
const byKey = new Map<string, Row>()
for (const r of rows) {
  const keys = keysFor(r.item, r.depth, r.facts)
  r.got.forEach((h, i) => {
    const fact = keys[i] ?? `#${i}`
    if (exclude.includes(fact)) return
    const m = perFact.get(fact) ?? perFact.set(fact, new Map()).get(fact)!
    const c = m.get(r.format) ?? m.set(r.format, { k: 0, n: 0 }).get(r.format)!
    c.n++; c.k += h ? 1 : 0
  })
  byKey.set(`${r.format}|${r.item}|${r.depth}|${r.rep}`, r)
}

const formats = [...new Set(rows.map(r => r.format))].sort()
// pooled accuracy with fields excluded, so one confusable field cannot drive the ranking
{
  const agg = new Map<string, { k: number; n: number }>()
  for (const r of rows) {
    const keys = keysFor(r.item, r.depth, r.facts)
    r.got.forEach((h, i) => {
      if (exclude.includes(keys[i])) return
      const c = agg.get(r.format) ?? agg.set(r.format, { k: 0, n: 0 }).get(r.format)!
      c.n++; c.k += h ? 1 : 0
    })
  }
  const meanOf = (f: string) => { const c = agg.get(f)!; return 100 * c.k / c.n }
  const rank = formats.slice().sort((a, b) => meanOf(b) - meanOf(a))
  const best = rank[0]
  console.log(`\n######## pooled accuracy, exclude=[${exclude.join(',')}] — ranking is decided by this choice, so report it`)
  console.log(rank.map(f => `${f}=${meanOf(f).toFixed(1)}`).join('  ') + `   (n per format = ${agg.get(best)!.n})`)
  // paired discordance vs the leader, on the reduced set
  for (const f of rank.slice(1)) {
    let bo = 0, co = 0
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
    console.log(`  ${best} vs ${f}: leader-only=${bo} other-only=${co} z=${n ? ((bo - co) / Math.sqrt(n)).toFixed(2) : '-'} ${n && Math.abs((bo - co) / Math.sqrt(n)) >= 1.96 ? 'p<0.05' : 'n.s.'}`)
  }
}
console.log(`\n######## per-fact accuracy (%) [block=${block}]  n per cell = ${(rows.filter(r => r.format === formats[0]).length * rows.filter(r => r.format === formats[0])[0]?.facts) / 1 ?? 0}`)
const head = ['fact', ...formats]
const table = [head]
const factsOrder = [...perFact.entries()].sort((a, b) => {
  const avg = (m: Map<string, { k: number; n: number }>) => [...m.values()].reduce((x, c) => x + c.k / c.n, 0) / m.size
  return avg(a[1]) - avg(b[1])
})
for (const [fact, m] of factsOrder) table.push([fact, ...formats.map(f => {
  const c = m.get(f)
  return c ? `${(100 * c.k / c.n).toFixed(0)}` : '-'
})])
const w = head.map((_, i) => Math.max(...table.map(r => String(r[i]).length)))
for (const r of table) console.log(r.map((c, i) => String(c).padEnd(w[i])).join(' | '))

// discordant pairs between two formats, on identical payloads/questions
console.log(`\n######## discordant answers: ${fmtA} vs ${fmtB} (same payload, same question)`)
let pairs = 0
for (const [key, a] of byKey) {
  const [f, item, depth, rep] = key.split('|')
  if (f !== fmtA) continue
  const b = byKey.get(`${fmtB}|${item}|${depth}|${rep}`)
  if (!b) continue
  const keys = keysFor(Number(item), Number(depth), a.facts)
  a.got.forEach((h, i) => {
    const hb = b.got[i]
    if (h === hb) return
    pairs++
    const line = (raw: string, i: number) => {
      const m = /^\s*(?:Q|q)?\s*(\d{1,2})\s*[:.：]\s*(.+)$/gm
      let mm: RegExpExecArray | null
      while ((mm = m.exec(raw))) if (Number(mm[1]) - 1 === i) return mm[2].trim()
      return '<no answer line>'
    }
    console.log(`  - item${item} d${depth} rep${rep} [${keys[i]}] gold=${JSON.stringify(a.expected[i])}`)
    console.log(`      ${fmtA}: ${h ? 'OK ' : 'BAD'} ${JSON.stringify(line(a.raw, i)).slice(0, 160)}`)
    console.log(`      ${fmtB}: ${hb ? 'OK ' : 'BAD'} ${JSON.stringify(line(b.raw, i)).slice(0, 160)}`)
  })
}
console.log(`  discordant answers: ${pairs}`)

// shared failure modes: questions that BOTH formats get wrong (the real improvement target)
console.log(`\n######## answers wrong in BOTH ${fmtA} and ${fmtB} (shared failure modes)`)
let shared = 0
const modeCount = new Map<string, number>()
for (const [key, a] of byKey) {
  const [f, item, depth, rep] = key.split('|')
  if (f !== fmtA) continue
  const b = byKey.get(`${fmtB}|${item}|${depth}|${rep}`)
  if (!b) continue
  const keys = keysFor(Number(item), Number(depth), a.facts)
  a.got.forEach((h, i) => {
    if (h || b.got[i]) return
    shared++
    const gold = a.expected[i]
    const mine = (raw: string, i: number) => {
      let mm: RegExpExecArray | null
      const m = /^\s*(?:Q|q)?\s*(\d{1,2})\s*[:.：]\s*(.+)$/gm
      while ((mm = m.exec(raw))) if (Number(mm[1]) - 1 === i) return mm[2].trim()
      return ''
    }
    const given = mine(a.raw, i)
    let mode = 'other'
    if (!given) mode = 'no answer line (format non-compliance or truncation)'
    else if (given.includes(gold)) mode = 'SCORER ARTIFACT: gold is inside the answer but normalization rejected it'
    else if (gold.split(/\s+/).length > 4 && given.split(/\s+/).length > 3) mode = 'paraphrased long text (note field) — judge-free exact match cannot pass'
    else if (new RegExp(`\\b${gold.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(given)) mode = 'gold present but with extra content'
    else if (/[A-Za-z]/.test(gold) && !/[A-Za-z]/.test(given)) mode = 'value replaced/omitted'
    else if (/^\d/.test(gold) && /\d/.test(given)) mode = 'wrong number (near-miss confusion?)'
    modeCount.set(mode, (modeCount.get(mode) ?? 0) + 1)
    if (shared <= Number(opts.show ?? 12)) {
      console.log(`  - item${item} d${depth} [${keys[i]}] gold=${JSON.stringify(gold).slice(0, 90)}`)
      console.log(`      ${fmtA} said ${JSON.stringify(given).slice(0, 130)}   | ${mode}`)
    }
  })
}
console.log(`  shared failures: ${shared}`)
for (const [m, n] of [...modeCount.entries()].sort((a, b) => b[1] - a[1])) console.log(`    ${n}\t${m}`)
