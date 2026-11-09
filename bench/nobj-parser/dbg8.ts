async function main() {
  const m: any = await import(new URL('../../dist/index.mjs', import.meta.url).href)
  const schema = { type: 'object', properties: { official_language: { type: 'string', name: 'Official language' }, capital: { type: 'string', name: 'Capital' }, population_m: { type: 'string', name: 'Population in millions' } } }
  const outs: [string, string][] = [
    ['display exact', 'Official language: Italian\nCapital: Berlin'],
    ['display wrong case', 'official language: italian\ncapital: berlin'],
    ['display wrong spacing', 'Official  language: Italian'],
    ['canonical snake', 'official_language: Italian\ncapital: Berlin'],
    ['camel', 'officialLanguage: Italian'],
    ['multiword with digit', 'Population in millions: 12'],
  ]
  for (const [name, text] of outs) {
    const v: any = await m.NObjParseNext(text, schema, { profile: 'full' })
    console.log(`${name.padEnd(22)} -> ${JSON.stringify(v)?.slice(0, 95)}`)
  }
  console.log(`stringify w/ name     -> ${JSON.stringify(await m.stringifyNObj({ official_language: 'Italian', population_m: '12' }, schema, {}))}`)
}
void main()
