// SPDX-License-Identifier: Apache-2.0
// Offline statistics over the JSONL produced by run.ts.
// Run = collection (expensive, model-dependent). Analyze = statistics (cheap, re-runnable).
//
// Bins: the unit of observation is ONE ANSWERED QUESTION, not one payload.
// Pairing: the same (model, lang, arm, item, depth, block, facts) probed in different formats
// is a paired design -> McNemar's exact-ish test on discordant pairs. Comparing formats with
// unpaired t-tests would throw away most of the power.

import { readFileSync, readdirSync } from 'node:fs'
import { slope, mcNemar } from '../lib/stats'
import { grade } from '../lib/answer-score'

interface Row {
  model: string; lang: string; arm: string; item: number; depth: number; format: string
  facts: number; block: string; rep: number; got: boolean[]; correct: number; missing: number
  accuracy: number; error?: string
  raw?: string; echoes?: number; answered?: number; expected?: string[]
}

// --rescore=1 recomputes hits from the stored raw text, so a scorer fix can be applied to an
// existing run without paying for the model again (and echo behaviour becomes measurable).
const RESCORE = process.argv.includes('--rescore=1')
// restrict to a payload subset so two runs with different --items stay comparable
const MAXITEM = process.argv.some(a => a.startsWith('--maxitem=')) ? Number(process.argv.find(a => a.startsWith('--maxitem='))!.split('=')[1]) : Infinity
// compare every arm against a FIXED reference arm (default: the best-scoring one). Needed for
// key-style questions where the reference is a design choice, not the observed winner.
const REF = (process.argv.find(a => a.startsWith('--ref=')) ?? '').split('=')[1] || null

function load(files: string[]): Row[] {
  const rows: Row[] = []
  for (const f of files) for (const line of readFileSync(f, 'utf8').split('\n')) {
    if (!line.trim()) continue
    const r = JSON.parse(line)
    if (r.error) continue
    if ((r as any).item !== undefined && (r as any).item > MAXITEM) continue
    if (RESCORE && r.raw) { const g = grade(r.expected, r.raw); r.got = g.hits; r.correct = g.correct; r.missing = g.missing; r.echoes = g.echoes ?? 0; r.answered = g.answered ?? 0 }
    rows.push(r)
  }
  return rows
}

function wilson(k: number, n: number): string {
  if (!n) return '-'
  const z = 1.96, p = k / n, den = 1 + z * z / n
  const c = (p + z * z / (2 * n)) / den
  const hw = z * Math.sqrt((p * (1 - p) + z * z / (4 * n)) / n) / den
  return `${(100 * p).toFixed(1)}±${(100 * hw).toFixed(1)}`
}


function analyze(rows: Row[], block: string, wantArm: string | null) {
  const byModel = new Map<string, Row[]>()
  // the floor arm (arm='single') is a different payload (flat, no decoys); pooling it biases
  // whichever format is used for the floor probe
  for (const r of rows) if (r.block === block && (wantArm ? r.arm === wantArm : true)) (byModel.get(r.model) ?? byModel.set(r.model, []).get(r.model)!).push(r)
  for (const [model, rs] of byModel) {
    const formats = [...new Set(rs.map(r => r.format))].sort()
    const depths = [...new Set(rs.map(r => r.depth))].sort((a, b) => a - b)
    console.log(`\n########## ${model} [block=${block}] answers=${rs.reduce((a, r) => a + r.facts, 0)}`)
    const perFmt = new Map<string, { k: number; n: number; answers: Map<string, boolean> }>()
    for (const f of formats) perFmt.set(f, { k: 0, n: 0, answers: new Map() })
    for (const r of rs) {
      const pf = perFmt.get(r.format)!
      r.got.forEach((h, i) => { pf.n++; pf.k += h ? 1 : 0; pf.answers.set(`${r.arm}|${r.item}|${r.depth}|${r.rep}|${i}`, h) })
    }
    const mean = (f: string) => { const p = perFmt.get(f)!; return p.n ? 100 * p.k / p.n : NaN }
    const best = REF && formats.includes(REF) ? REF : formats.reduce((a, b) => (mean(b) > mean(a) ? b : a), formats[0])
    // noans% = share of questions with NO usable answer (answer line absent, or the question was
    // restated instead of answered). acc|ans = accuracy restricted to actually answered questions.
    const noansPct = (f: string) => {
      const rr = rs.filter(r => r.format === f)
      const tot = rr.reduce((a, r) => a + r.facts, 0), ans = rr.reduce((a, r) => a + (r.answered ?? r.facts), 0)
      return tot ? `${(100 * (tot - ans) / tot).toFixed(0)}` : '-'
    }
    const accAns = (f: string) => {
      const rr = rs.filter(r => r.format === f)
      const ans = rr.reduce((a, r) => a + (r.answered ?? r.facts), 0)
      return ans ? `${(100 * rr.reduce((a, r) => a + r.correct, 0) / ans).toFixed(1)}` : '-'
    }
    const table = [['format', 'acc% [95%CI]', 'n', 'noans%', 'acc|ans', (REF ? `vs ref=${REF} (McNemar)` : 'vs best (McNemar)'), ...depths.map(d => `d${d}%`)]]
    for (const f of formats) {
      const pf = perFmt.get(f)!
      // depth column: pooled answers at that depth
      const dAcc = depths.map(d => {
        let k = 0, n = 0
        for (const r of rs) if (r.format === f && r.depth === d) { k += r.correct; n += r.facts }
        return n ? `${(100 * k / n).toFixed(1)}` : '-'
      })
      // align by key (arm|item|depth|rep|idx), not by insertion order
      const keys = [...perFmt.get(best)!.answers.keys()].filter(k => pf.answers.has(k))
      const m = f === best ? { z: null, note: '(reference)' } : mcNemar(keys.map(k => perFmt.get(best)!.answers.get(k)!), keys.map(k => pf.answers.get(k)!))
      table.push([f, `${mean(f).toFixed(1)} [${wilson(pf.k, pf.n)}]`, String(pf.n), noansPct(f), accAns(f), f === best ? '(reference)' : `${m.b_only}/${m.c_only} z=${m.z?.toFixed(2)} ${m.note}`, ...dAcc])
    }
    const w = table[0].map((_, i) => Math.max(...table.map(r => String(r[i]).length)))
    for (const r of table) console.log(r.map((c, i) => String(c).padEnd(w[i])).join(' | '))
    // depth slope per format, computed on per-depth accuracies
    const sl = formats.map(f => {
      const ys = depths.map(d => {
        let k = 0, n = 0
        for (const r of rs) if (r.format === f && r.depth === d) { k += r.correct; n += r.facts }
        return n ? 100 * k / n : NaN
      })
      return `${f}:${(slope(depths, ys) ?? NaN).toFixed(2)}`
    })
    console.log('slope pp/level  ' + sl.join(' '))
    const ms = formats.map(mean)
    console.log(`spread (max-min mean): ${(Math.max(...ms) - Math.min(...ms)).toFixed(1)} pp`)
    // noise floor from the replicate block: per-answer SD across seeds within a cell
    const cells = new Map<string, number[]>()
    for (const r of rs) {
      const key = `${r.format}|${r.item}|${r.depth}`
      ;(cells.get(key) ?? cells.set(key, []).get(key)!).push(r.accuracy)
    }
    const sds = [...cells.values()].filter(a => a.length > 1).map(a => {
      const m = a.reduce((x, y) => x + y, 0) / a.length
      return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1)) * 100
    })
    if (sds.length) console.log(`noise floor (mean per-item SD across seeds, ${sds.length} cells): ${(sds.reduce((a, b) => a + b, 0) / sds.length).toFixed(1)} pp`)
  }
}

const files = process.argv.slice(2).filter(a => !a.startsWith('--'))
const blocks = (process.argv.find(a => a.startsWith('--blocks=')) ?? '--blocks=protocol').split('=')[1].split(',')
const rows = load(files.length ? files : readdirSync('bench/model-read/out').filter(f => f.endsWith('.jsonl')).map(f => `bench/model-read/out/${f}`))
console.log(`loaded ${rows.length} rows from ${files.length || 'all'} file(s)`)
const arm = (process.argv.find(a => a.startsWith('--arm=')) ?? '--arm=bind').split('=')[1]

for (const b of blocks) analyze(rows, b, arm === 'all' ? null : arm)
