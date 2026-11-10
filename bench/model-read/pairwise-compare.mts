// SPDX-License-Identifier: Apache-2.0
/**
 * Paired comparison ACROSS runs (different conditions, same design): matched by
 * (format, item, depth, rep, question index). Always re-grades from the stored raw text, so
 * comparing a run recorded before a scorer fix against one recorded after it is still valid.
 *
 * Run: npx tsx bench/model-read/pairwise-compare.mts A.jsonl B.jsonl [--format=nobj] [--block=protocol]
 */
import { grade } from '../lib/answer-score.mts'
import { mcNemar } from '../lib/stats.mts'
import { readRows } from '../lib/jsonl.mts'
import { flag, knownFlags, positional } from '../lib/cli.mts'

interface Row {
  format: string
  block: string
  item: number
  depth: number
  rep?: number
  expected: string[]
  raw?: string
  error?: string
}

const fmt = flag('format', 'nobj')
const block = flag('block', 'protocol')
knownFlags(['format', 'block'])
const files = positional()
if (files.length !== 2) throw new Error('usage: pairwise-compare.mts A.jsonl B.jsonl --format=nobj')

/** question-level correct flags keyed by `item|depth|rep|idx`, re-graded from raw text */
function load(f: string): Map<string, boolean> {
  const m = new Map<string, boolean>()
  for (const r of readRows<Row>(f)) {
    if (r.error || r.format !== fmt || r.block !== block) continue
    const g = grade(r.expected, r.raw ?? '')
    r.expected.forEach((_, idx) => m.set(`${r.item}|${r.depth}|${r.rep ?? 0}|${idx}`, g.hits[idx]))
  }
  return m
}

const [A, B] = files.map(load)
const keys = [...A.keys()].filter(k => B.has(k))
const a = keys.map(k => A.get(k)!)
const b = keys.map(k => B.get(k)!)
const m = mcNemar(a, b)
const pa = (100 * a.filter(Boolean).length) / a.length
const pb = (100 * b.filter(Boolean).length) / b.length
console.log(`format=${fmt}  n=${keys.length}`)
console.log(`  A ${files[0].split('/').pop()}  ${pa.toFixed(1)}%`)
console.log(`  B ${files[1].split('/').pop()}  ${pb.toFixed(1)}%   diff ${(pb - pa).toFixed(1)} pp`)
console.log(`  McNemar ${m.b_only}/${m.c_only} z=${m.z?.toFixed(2)} ${m.note}`)
