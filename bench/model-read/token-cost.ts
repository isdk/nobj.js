// SPDX-License-Identifier: Apache-2.0
// Token cost per arm, measured with the SERVER's own tokenizer (POST /tokenize).
// Why: a large part of any "format tax" on small models is representational overhead --
// how many tokens the same facts occupy, and whether key names fragment into many tokens.
// This script runs no generation, so it is free to add to any run.
import { buildCS, CS_ABBREV, CS_CAMEL, CS_CJKSTACK, CS_OPAQUE, CS_PINYIN, CS_RARE, CS_VERBOSE } from './corpus-commonsense-records'
import { renderSet as renderCS } from './record-set-arms-commonsense'
import { setKeyMap, setVerboseKeys } from './serialization-arms'

const base = process.argv.find(a => a.startsWith('--base-url='))!.split('=')[1]
// llama-server exposes /tokenize at the root, not under /v1
const origin = new URL(base).origin
const model = (process.argv.find(a => a.startsWith('--model=')) ?? '--model=x').split('=')[1]
const depths = (process.argv.find(a => a.startsWith('--depths=')) ?? '--depths=1,4,7').split('=')[1].split(',').map(Number)
const items = Number((process.argv.find(a => a.startsWith('--items=')) ?? '--items=4').split('=')[1])
const fmts = (process.argv.find(a => a.startsWith('--formats=')) ?? '').split('=')[1]
  ?.split(',').filter(Boolean) as string[]
const langs = (process.argv.find(a => a.startsWith('--langs=')) ?? '--langs=en').split('=')[1].split(',') as ('en' | 'zh')[]

async function count(text: string): Promise<number> {
  const res = await fetch(`${origin}/tokenize`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ model, content: text, add_special: true }),
  })
  if (!res.ok) throw new Error(`tokenize HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`)
  const j = await res.json()
  return (j.tokens ?? []).length
}

setVerboseKeys(k => CS_VERBOSE[k] ?? `${k}_value`)
for (const [arm, map] of [['abbrev', CS_ABBREV], ['opaque', CS_OPAQUE], ['camel', CS_CAMEL], ['rare', CS_RARE], ['pinyin', CS_PINYIN], ['cjkstack', CS_CJKSTACK]] as const) setKeyMap(arm, k => map[k] ?? k)
async function main() {
const rows: { lang: string, fmt: string, depth: number, tokens: number, chars: number }[] = []
for (const lang of langs) {
  for (const depth of depths) {
    for (let i = 0; i < items; i++) {
      const cs = buildCS(i + 1, depth, 2, lang)[i]
      for (const f of fmts) {
        const text = renderCS(cs, f as never, lang)
        rows.push({ lang, fmt: f, depth, tokens: await count(text), chars: text.length })
      }
    }
  }
}
const key = (r: typeof rows[number]) => `${r.lang}/${r.fmt}`
const agg = new Map<string, { t: number[], d: Record<number, number> }>()
for (const r of rows) {
  const a = agg.get(key(r)) ?? { t: [], d: {} }
  a.t.push(r.tokens); a.d[r.depth] = (a.d[r.depth] ?? 0) + r.tokens
  agg.set(key(r), a)
}
console.log('arm          | mean tokens | d1    d4    d7   | chars/token')
for (const [k, a] of agg) {
  const mean = a.t.reduce((x, y) => x + y, 0) / a.t.length
  const ds = [1, 4, 7].map(d => String(Math.round((a.d[d] ?? 0) / items)).padEnd(6)).join(' ')
  const chars = rows.filter(r => key(r) === k).reduce((x, y) => x + y.chars, 0) / a.t.reduce((x, y) => x + y, 0)
  console.log(`${k.padEnd(13)}| ${mean.toFixed(1).padStart(11)} | ${ds}| ${chars.toFixed(2)}`)
}
}
void main()