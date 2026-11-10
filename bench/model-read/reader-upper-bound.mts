// SPDX-License-Identifier: Apache-2.0
/**
 * How much of a "comprehension" loss is actually a BINDING loss, i.e. recoverable by a tolerant
 * reader that ignores question order?
 *
 * Upper bound: for each expected value, scan ALL lines of the raw reply (including lines the strict
 * extractor discarded) for an unused line that the SAME scorer accepts. If the upper bound is above
 * the positional score, the information was in the reply but attached to the wrong question - that
 * gap is a binding failure, not a reading failure.
 *
 * Run: npx tsx bench/model-read/reader-upper-bound.mts bench/model-read/out/*.jsonl [--block=protocol]
 */
import { grade, isCorrect } from '../lib/answer-score.mts'
import { readRows } from '../lib/jsonl.mts'
import { flag, knownFlags, positional } from '../lib/cli.mts'

interface Row {
  format: string
  block: string
  expected: string[]
  raw?: string
  error?: string
}

const block = flag('block', 'protocol')
knownFlags(['block'])

for (const f of positional()) {
  const positionalHits = new Map<string, [number, number]>()
  const recoverable = new Map<string, [number, number]>()
  for (const r of readRows<Row>(f)) {
    if (r.error || r.block !== block) continue
    const g = grade(r.expected, r.raw ?? '')
    // drop the question marker so a reply that echoes `Q3:` is compared on its content
    const body = (r.raw ?? '')
      .split('\n')
      .map(x => x.replace(/^\s*Q?\d{1,2}\s*[:.：）)]\s*/, '').trim())
      .filter(Boolean)
    const used = new Set<number>()
    let recovered = 0
    for (const e of r.expected) {
      const i = body.findIndex((b, j) => !used.has(j) && isCorrect(e, b))
      if (i < 0) continue
      recovered++
      used.add(i)
    }
    for (const m of [positionalHits, recoverable]) {
      if (!m.has(r.format)) m.set(r.format, [0, 0])
    }
    positionalHits.get(r.format)![0] += g.correct
    positionalHits.get(r.format)![1] += r.expected.length
    recoverable.get(r.format)![0] += recovered
    recoverable.get(r.format)![1] += r.expected.length
  }
  console.log(`# ${f}`)
  const table = [['format', 'positional%', 'reader-upper-bound%', 'binding gap pp', 'n']]
  for (const [fmt, [k, n]] of positionalHits) {
    const [k2] = recoverable.get(fmt)!
    table.push([fmt, (100 * k / n).toFixed(1), (100 * k2 / n).toFixed(1), (100 * (k2 - k) / n).toFixed(1), String(n)])
  }
  console.table(table)
}
