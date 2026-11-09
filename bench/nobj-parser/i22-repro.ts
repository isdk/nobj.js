// I-22 repro: what exactly the ```json fence path does to a multi-word-key pretty-printed JSON body.
import { readFileSync } from 'node:fs'
import { extractCodeBlock } from '@isdk/util'
import { jsonRepair } from '@isdk/json-repair'
import { NObjParseNext } from '../../dist/index.mjs'

const { raw, gold } = JSON.parse(readFileSync('/tmp/case.json', 'utf-8'))
const labels = Object.keys(gold)
const schema = { type: 'object', properties: Object.fromEntries(labels.map(k => [k, { type: 'string' }])) }

const shown = (t, v) => console.log(`\n--- ${t} ---\n${JSON.stringify(v).slice(0, 420)}`)

const block = extractCodeBlock(raw.trim(), ['json', 'yaml'])
console.log('extractCodeBlock -> typeof', typeof block, 'lang', block?.lang, 'is boxed String:', block instanceof String)

const body = String(block)
shown('raw JSON body as primitive string, JSON.parse', (() => { try { return JSON.parse(body) } catch (e) { return `JSON.parse fails: ${e.message}` } })())
shown('jsonRepair(primitive body, schema)', await jsonRepair(body, schema))
shown('jsonRepair(boxed body as passed today, schema)', await jsonRepair(block, schema))
shown('NObjParseNext(raw, schema) - production full default', await NObjParseNext(raw, schema, { profile: 'full' }))
shown('NObjParseNext(raw, schema, {fences:off})', await NObjParseNext(raw, schema, { profile: 'full', fences: 'off' }))

const flat = v => { const out = {}; const walk = (o, p) => { for (const [k, x] of Object.entries(o ?? {})) { if (x && typeof x === 'object') walk(x, p ? `${p}.${k}` : k); else out[p ? `${p}.${k}` : k] = String(x) } return out }; return walk(v, '') }
for (const [name, v] of [['full default', await NObjParseNext(raw, schema, { profile: 'full' })], ['fences off', await NObjParseNext(raw, schema, { profile: 'full', fences: 'off' })]]) {
  const f = flat(v)
  const hit = labels.filter(k => f[k] === gold[k]).length
  console.log(`\n${name}: exact gold fields ${hit}/${labels.length}; keys produced: ${Object.keys(f).slice(0, 6).join(' | ')}`)
}
