async function main() {
  const m: any = await import(new URL('../../dist/index.mjs', import.meta.url).href)
  const mk = (keys: string[]) => ({ type: 'object', properties: Object.fromEntries(keys.map(k => [k, { type: 'string' }])) })
  const cases: [string, string, any][] = [
    ['single + schema', 'Capital: Berlin\nName: France\n', mk(['Capital', 'Name'])],
    ['multiword + schema', 'Official language: Italian\nCapital: Berlin\n', mk(['Official language', 'Capital'])],
    ['multiword declared, snake output', 'official_language: Italian\nCapital: Berlin\n', mk(['Official language', 'Capital'])],
    ['multiword, no schema', 'Official language: Italian\nCapital: Berlin\n', {}],
    ['multiword + schema, other fields present', 'Country: France\nOfficial language: Italian\nCapital: Berlin\n', mk(['Country', 'Official language', 'Capital'])],
    ['quoted multiword + schema', '"Official language": Italian\nCapital: Berlin\n', mk(['Official language', 'Capital'])],
  ]
  for (const [name, text, schema] of cases) {
    const v: any = await m.NObjParseNext(text, schema, { profile: 'full' })
    console.log(`${name.padEnd(38)} -> ${JSON.stringify(v)?.slice(0, 110)}`)
  }
}
void main()
