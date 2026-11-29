// SPDX-License-Identifier: Apache-2.0
/**
 * Token cost per arm, counted by the SERVER's own tokenizer (`POST /tokenize`).
 *
 * Why this exists: a large part of any "format tax" on a small model is representational overhead -
 * how many tokens the same facts occupy, and whether the key names fragment. This script generates
 * nothing, so it is free to run alongside any run and to re-run after a renderer change.
 *
 * Run: npx tsx bench/model-read/token-cost.mts --base-url http://127.0.0.1:8080/v1 --model <id>
 *        --formats json,yaml,nobj --depths 1,4,7 --items 4 --langs en
 */
import { buildCS, useCommonsenseKeyMaps } from './corpus-commonsense-records.mts'
import { renderSet as renderCS } from './record-set-arms-commonsense.mts'
import type { FormatName, Lang } from './serialization-arms.mts'
import { flag, flagOpt, knownFlags, listFlag, numFlag } from '../lib/cli.mts'
import { printTable } from '../lib/table.mts'

useCommonsenseKeyMaps()

const base = flagOpt('base-url')
if (!base) throw new Error('token-cost: --base-url is required (it is the only way to get the server tokenizer)')
// llama-server exposes /tokenize at the root, not under /v1
const origin = new URL(base).origin
const model = flag('model', 'x')
const depths = listFlag('depths', ['1', '4', '7']).map(Number)
const items = numFlag('items', 4)
const fmts = listFlag('formats', []) as FormatName[]
const langs = listFlag('langs', ['en']) as Lang[]
knownFlags(['base-url', 'model', 'formats', 'depths', 'items', 'langs', 'json'])
if (!fmts.length) throw new Error('token-cost: --formats is required, e.g. --formats=json,yaml,nobj')
for (const l of langs) if (l !== 'en' && l !== 'zh') throw new Error(`token-cost: unknown lang ${JSON.stringify(l)}`)
for (const d of depths) if (!Number.isInteger(d) || d < 1) throw new Error(`token-cost: depth must be a positive integer, got ${d}`)

async function count(text: string): Promise<number> {
  const res = await fetch(`${origin}/tokenize`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ model, content: text, add_special: true }),
  })
  if (!res.ok) throw new Error(`tokenize HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`)
  const body = (await res.json()) as { tokens?: unknown[] }
  return (body.tokens ?? []).length
}

interface Cell { lang: Lang, fmt: FormatName, depth: number, tokens: number, chars: number }

async function main(): Promise<void> {
  const rows: Cell[] = []
  for (const lang of langs) {
    for (const depth of depths) {
      for (let i = 0; i < items; i++) {
        const cs = buildCS(i + 1, depth, 2, lang)[i]
        for (const f of fmts) {
          const text = renderCS(cs, f, lang)
          rows.push({ lang, fmt: f, depth, tokens: await count(text), chars: text.length })
        }
      }
    }
  }

  const key = (r: Cell) => `${r.lang}/${r.fmt}`
  interface Agg { tokens: number[]; byDepth: Map<number, number>; chars: number }
  const agg = new Map<string, Agg>()
  for (const r of rows) {
    const a: Agg = agg.get(key(r)) ?? { tokens: [], byDepth: new Map<number, number>(), chars: 0 }
    a.tokens.push(r.tokens)
    a.byDepth.set(r.depth, (a.byDepth.get(r.depth) ?? 0) + r.tokens)
    a.chars += r.chars
    agg.set(key(r), a)
  }

  const table = [['arm', 'mean tokens', ...depths.map(d => `d${d}`), 'chars/token']]
  for (const [k, a] of agg) {
    const mean = a.tokens.reduce((x, y) => x + y, 0) / a.tokens.length
    const total = a.tokens.reduce((x, y) => x + y, 0)
    table.push([
      k, mean.toFixed(1),
      ...depths.map(d => String(Math.round((a.byDepth.get(d) ?? 0) / items))),
      (a.chars / total).toFixed(2),
    ])
  }
  console.log(printTable(table))
  const jsonOut = flagOpt('json')
  if (jsonOut) {
    const { writeFile } = await import('node:fs/promises')
    await writeFile(jsonOut, `${JSON.stringify({ model, depths, items, langs, rows }, null, 2)}\n`)
    console.log(`wrote ${jsonOut}`)
  }
}

void main().catch(e => {
  console.error(e instanceof Error ? e.message : e)
  process.exit(1)
})
