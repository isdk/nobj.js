// Why does the `json` writer arm score so low? Trace the fastpath decision.
import { readFileSync } from 'node:fs'
const FENCE = String.fromCharCode(96, 96, 96)
async function main() {
  const m: any = await import(new URL('../../dist/index.mjs', import.meta.url).href)
  const rows = readFileSync('bench/nobj-parser/out/writer-1b.jsonl', 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l))
  const r = rows.find(x => x.arm === 'json' && x.corpus === 'plain')
  const keys = Object.keys(r.gold)
  const schema = { type: 'object', properties: Object.fromEntries(keys.map(k => [k, { type: 'string' }])) }
  const clean = r.raw.replace(/^```[^\n]*\n/, '').replace(/```\s*$/, '')
  console.log('parsed(fenced)  ->', JSON.stringify(Object.fromEntries(Object.entries((await m.NObjParseNext(r.raw, schema, { profile: 'full' })) ?? {}).slice(0, 3))))
  console.log('parsed(unfenced)->', JSON.stringify(Object.fromEntries(Object.entries((await m.NObjParseNext(clean, schema, { profile: 'full' })) ?? {}).slice(0, 3))))
  try { const j = JSON.parse(clean); console.log(`JSON.parse(model text) OK: ${Object.keys(j).length} keys, Capital=${JSON.stringify(j.Capital)}`) }
  catch (e: any) { console.log(`JSON.parse(model text) FAILS: ${String(e.message).slice(0, 140)}`) }
  const gold = JSON.stringify(Object.fromEntries(keys.map(k => [k, r.gold[k]])))
  const fencedGold = FENCE + 'json\n' + gold + '\n' + FENCE
  console.log('parsed(valid json, fenced) ->', JSON.stringify(Object.entries((await m.NObjParseNext(fencedGold, schema, { profile: 'full' })) ?? {}).slice(0, 3)))
  console.log('--- last 4 lines of model output ---')
  console.log(r.raw.split('\n').slice(-4).map(l => JSON.stringify(l)).join('\n'))
}
void main()
