async function main() {
  const m: any = await import(new URL('../../dist/index.mjs', import.meta.url).href)
  const FENCE = String.fromCharCode(96, 96, 96)
  const cases: [string, string][] = [
    ['single-word keys', '{"Capital": "Berlin", "Country": "France"}'],
    ['multi-word keys', '{"Capital": "Berlin", "Official language": "Italian"}'],
    ['multi-word + comma in value', '{"Capital": "Berlin", "Note": "twice, in 1910 and 1963"}'],
    ['many keys', JSON.stringify(Object.fromEntries(Array.from({ length: 16 }, (_, i) => [`Key ${i}`, `v${i}`])))],
  ]
  const schema = (t: string) => { const j = JSON.parse(t); return { type: 'object', properties: Object.fromEntries(Object.keys(j).map(k => [k, { type: 'string' }])) } }
  for (const [name, json] of cases) {
    for (const [label, text] of [['bare', json], ['fenced', FENCE + 'json\n' + json + '\n' + FENCE]] as [string, string][]) {
      const v: any = await m.NObjParseNext(text, schema(json), { profile: 'full' })
      console.log(`${name.padEnd(28)} ${label.padEnd(7)} -> ${JSON.stringify(v)?.slice(0, 100)}`)
    }
  }
}
void main()
