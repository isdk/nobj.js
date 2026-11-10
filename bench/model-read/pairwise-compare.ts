// SPDX-License-Identifier: Apache-2.0
// Paired comparison ACROSS runs (different conditions, same design): matched by
// (format, item, depth, rep, question index). Always uses the current scorer via --rescore,
// so comparing a run scored before a scorer fix against one scored after is still valid.
import { readFileSync } from 'node:fs'
import { grade } from '../lib/answer-score'
import { mcNemar } from '../lib/stats'

const files = process.argv.slice(2).filter(a => !a.startsWith('--'))
const fmt = (process.argv.find(a => a.startsWith('--format=')) ?? '--format=nobj').split('=')[1]
if (files.length !== 2) throw new Error('usage: pairwise.ts A.jsonl B.jsonl --format=nobj')

/** question-level correct flags keyed by `item|depth|rep|idx`, re-graded from raw text */
function load(f: string): Map<string, boolean> {
  const m = new Map<string, boolean>()
  for (const line of readFileSync(f, 'utf8').split('\n')) {
    if (!line.trim()) continue
    const r = JSON.parse(line)
    if (r.error || r.format !== fmt || r.block !== 'protocol') continue
    const g = grade(r.expected, r.raw ?? '')
    r.expected.forEach((_: string, idx: number) => m.set(`${r.item}|${r.depth}|${r.rep ?? 0}|${idx}`, g.hits[idx]))
  }
  return m
}

const [A, B] = files.map(load)
const keys = [...A.keys()].filter(k => B.has(k))
const a = keys.map(k => A.get(k)!), b = keys.map(k => B.get(k)!)
const m = mcNemar(a, b)
const pa = 100 * a.filter(Boolean).length / a.length, pb = 100 * b.filter(Boolean).length / b.length
console.log(`format=${fmt}  n=${keys.length}`)
console.log(`  A ${files[0].split('/').pop()}  ${pa.toFixed(1)}%`)
console.log(`  B ${files[1].split('/').pop()}  ${pb.toFixed(1)}%   diff ${(pb - pa).toFixed(1)} pp`)
console.log(`  McNemar ${m.b_only}/${m.c_only} z=${m.z?.toFixed(2)} ${m.note}`)
