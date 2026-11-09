// F5: how often does the model drop field NAMES entirely? F6: when a hazard field is wrong,
// did the MODEL change the value, or did the READER?
import { readFileSync } from 'node:fs'
const rows = readFileSync('bench/nobj-parser/out/writer-1b.jsonl', 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l))
// A previous version required the key to start unquoted, so every JSON line ("Country": "France")
// counted as "no keys" - a bench detector artifact, not a model behavior. Quotes and - / * bullets
// and { } wrappers must all count as named-key evidence.
const KEYLINE = /^\s*[-*]?\s*"?[A-Za-z\u4e00-\u9fff][^"\n:：]{0,64}"?\s*[:：]/

async function main() {
  const m: any = await import(new URL('../../dist/index.mjs', import.meta.url).href)
  let f5 = 0, f5rows: any[] = []
  const wrong: any[] = []
  for (const r of rows) {
    const lines = (r.raw ?? '').split('\n').filter(x => x.trim() && !/^\s*```/.test(x))
    const named = lines.filter(l => KEYLINE.test(l)).length
    if (named === 0) { f5++; f5rows.push({ task: r.task, arm: r.arm, corpus: r.corpus, chars: r.chars, sample: (r.raw ?? '').replace(/\n/g, ' ⏎ ').slice(0, 120) }) }
    const keys = Object.keys(r.gold)
    const props: any = {}
    for (const k of keys) props[k.toLowerCase().replace(/[^a-z0-9]+/g, '_')] = { type: 'string', name: k }
    let parsed: any
    try { parsed = await m.NObjParseNext(r.raw, { type: 'object', properties: props }, { profile: 'full' }) } catch (e: any) { parsed = null }
    if (r.corpus !== 'hazard' || !parsed || typeof parsed !== 'object') continue
    for (const k of keys) {
      const got = parsed[k] ?? parsed[k.toLowerCase().replace(/[^a-z0-9]+/g, '_')]
      if (got === undefined) continue
      if (String(got) !== r.gold[k]) wrong.push({ arm: r.arm, field: k, want: r.gold[k], got: String(got), goldInRaw: r.raw.includes(r.gold[k]), gotInRaw: r.raw.includes(String(got)) })
    }
  }
  console.log(`F5 rows with ZERO named key lines: ${f5}/${rows.length}`)
  for (const r of f5rows.slice(0, 4)) console.log(`  ${r.arm}/${r.corpus} task=${r.task} chars=${r.chars}\n    ${r.sample}`)
  console.log(`\nF6 nobj_schema wrong values on hazard corpus: ${wrong.length}`)
  for (const w of wrong) console.log(`  ${w.arm} ${w.field}: want=${JSON.stringify(w.want)} got=${JSON.stringify(w.got)} goldTextInRaw=${w.goldInRaw} gotTextInRaw=${w.gotInRaw}`)
}
void main()
