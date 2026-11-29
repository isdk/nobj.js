// SPDX-License-Identifier: Apache-2.0
/**
 * Paired comparison ACROSS runs (different conditions, same design): matched by
 * (format, item, depth, rep, question index). Always re-grades from the stored raw text, so
 * comparing a run recorded before a scorer fix against one recorded after it is still valid.
 *
 * This is the only place cross-condition pairs are formed; `analyze.mts` refuses to pool conditions
 * because a question style is a CONDITION, not noise.
 *
 * Run: npx tsx bench/model-read/pairwise-compare.mts A.jsonl B.jsonl [--format=nobj] [--block=protocol]
 */
import { pathToFileURL } from 'node:url'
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

export interface PairResult {
  format: string
  a: string
  b: string
  n: number
  accA: number
  accB: number
  diffPp: number
  bOnly: number
  cOnly: number
  z: number | null
  note: string
}

/** question-level correct flags keyed by `item|depth|rep|idx`, re-graded from raw text */
function load(f: string, fmt: string, block: string): Map<string, boolean> {
  const m = new Map<string, boolean>()
  for (const r of readRows<Row>(f)) {
    if (r.error || r.format !== fmt || r.block !== block) continue
    const g = grade(r.expected, r.raw ?? '')
    r.expected.forEach((_, idx) => m.set(`${r.item}|${r.depth}|${r.rep ?? 0}|${idx}`, g.hits[idx]))
  }
  return m
}

export function pairwise(fileA: string, fileB: string, format: string, block = 'protocol'): PairResult {
  const A = load(fileA, format, block)
  const B = load(fileB, format, block)
  const keys = [...A.keys()].filter(k => B.has(k))
  if (!keys.length) throw new Error(`no question-level overlap between ${fileA} and ${fileB} for format=${format}`)
  const a = keys.map(k => A.get(k)!)
  const b = keys.map(k => B.get(k)!)
  const m = mcNemar(a, b)
  const accA = (100 * a.filter(Boolean).length) / a.length
  const accB = (100 * b.filter(Boolean).length) / b.length
  return {
    format,
    a: fileA,
    b: fileB,
    n: keys.length,
    accA,
    accB,
    diffPp: accB - accA,
    bOnly: m.b_only,
    cOnly: m.c_only,
    z: m.z ?? null,
    note: m.note,
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const fmt = flag('format', 'nobj')
  const block = flag('block', 'protocol')
  knownFlags(['format', 'block'])
  const files = positional()
  if (files.length !== 2) throw new Error('usage: pairwise-compare.mts A.jsonl B.jsonl --format=nobj')
  const r = pairwise(files[0]!, files[1]!, fmt, block)
  console.log(`format=${fmt}  n=${r.n}`)
  console.log(`  A ${r.a.split('/').pop()}  ${r.accA.toFixed(1)}%`)
  console.log(`  B ${r.b.split('/').pop()}  ${r.accB.toFixed(1)}%   diff ${r.diffPp.toFixed(1)} pp`)
  console.log(`  McNemar ${r.bOnly}/${r.cOnly} z=${r.z?.toFixed(2)} ${r.note}`)
}
