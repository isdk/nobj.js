import { readFileSync } from 'node:fs'
async function main() {
  const m: any = await import(new URL('../../dist/index.mjs', import.meta.url).href)
  const rows = readFileSync('out/writer-1b.jsonl', 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l))
  const cls = { swallow: 0, jsonDebris: 0, other: 0 } as Record<string, number>
  const samples: Record<string, string[]> = { swallow: [], jsonDebris: [], other: [] }
  for (const r of rows) {
    const keys = Object.keys(r.gold)
    const schema = { type: 'object', properties: Object.fromEntries(keys.map(k => [k, { type: 'string' }])) }
    const v: any = await m.NObjParseNext(r.raw, schema, { profile: 'full' }) ?? {}
    for (const k of keys) {
      const got = v[k]
      if (got === undefined) continue
      const want = r.gold[k]
      if (String(got).trim() === String(want).trim()) continue
      const s = String(got)
      const kind = /\n[^\n]{1,40}: /.test(s) ? 'swallow' : /^["{[]|,\s*["{]/.test(s) ? 'jsonDebris' : 'other'
      cls[kind]++; if (samples[kind].length < 2) samples[kind].push(`${r.arm}/${r.corpus} ${k}: ${JSON.stringify(s.slice(0, 70))}`)
    }
  }
  console.log('wrong-value attribution (reader nobj_schema, all 64 rows):')
  for (const [k, n] of Object.entries(cls)) console.log(`  ${k.padEnd(11)} ${n}`)
  for (const [k, arr] of Object.entries(samples)) if (arr.length) console.log(`\n  ${k} examples:\n    ` + arr.join('\n    '))
}
void main()
