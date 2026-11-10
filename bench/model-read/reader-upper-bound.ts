// SPDX-License-Identifier: Apache-2.0
// How much of a "comprehension" loss is actually a BINDING loss, i.e. recoverable by a
// tolerant reader that ignores question order? Upper bound: for each expected value, scan ALL
// lines of the raw reply (including lines the strict extractor discarded) for an unused line
// that the SAME scorer accepts. matched >= positional means the information was in the reply
// but attached to the wrong question.
import { readFileSync } from 'node:fs'
import { grade, isCorrect } from '../lib/answer-score'

const files = process.argv.slice(2).filter(a => !a.startsWith('--'))
const block = (process.argv.find(a => a.startsWith('--block=')) ?? '--block=protocol').split('=')[1]
for (const f of files) {
  const pos = new Map<string, [number, number]>()
  const rec = new Map<string, [number, number]>()
  for (const line of readFileSync(f, 'utf8').split('\n')) {
    if (!line.trim()) continue
    const r = JSON.parse(line)
    if (r.error || r.block !== block) continue
    const g = grade(r.expected, r.raw ?? '')
    const body = (r.raw ?? '').split('\n').map(x => x.replace(/^\s*Q?\d{1,2}\s*[:.：）)]\s*/, '').trim()).filter(Boolean)
    const used = new Set<number>()
    let recovered = 0
    for (const e of r.expected) {
      // positional first: a positional hit counts as recovered too (and consumes nothing)
      if (body.some((b, i) => !used.has(i) && isCorrect(e, b))) { recovered++; used.add(body.findIndex((b, i) => !used.has(i) && isCorrect(e, b))) }
    }
    for (const m of [pos, rec]) if (!m.has(r.format)) m.set(r.format, [0, 0])
    pos.get(r.format)![0] += g.correct; pos.get(r.format)![1] += r.expected.length
    rec.get(r.format)![0] += recovered; rec.get(r.format)![1] += r.expected.length
  }
  console.log(`# ${f}`)
  const head = [['format', 'positional%', 'reader-upper-bound%', 'binding gap pp', 'n']]
  for (const [fmt, [k, n]] of pos) {
    const [k2] = rec.get(fmt)!
    head.push([fmt, (100 * k / n).toFixed(1), (100 * k2 / n).toFixed(1), (100 * (k2 - k) / n).toFixed(1), String(n)])
  }
  console.table(head)
}
