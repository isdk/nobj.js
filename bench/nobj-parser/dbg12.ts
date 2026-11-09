async function main() {
  const m: any = await import(new URL('../../dist/index.mjs', import.meta.url).href)
  const cases: [string, string][] = [
    ['keys single word', '{"Capital": "Berlin", "Country": "France"}'],
    ['one spaced key', '{"Capital": "Berlin", "Official language": "Italian"}'],
    ['one underscore key', '{"Capital": "Berlin", "official_language": "Italian"}'],
    ['spaced key first', '{"Official language": "Italian", "Capital": "Berlin"}'],
    ['two lines, spaced', '{\n"Capital": "Berlin",\n"Official language": "Italian"\n}'],
  ]
  for (const [name, text] of cases) {
    const keys = [...text.matchAll(/"([^"]+)"\s*:/g)].map(x => x[1])
    const schema = { type: 'object', properties: Object.fromEntries(keys.map(k => [k, { type: 'string' }])) }
    const full: any = await m.NObjParseNext(text, schema, { profile: 'full' })
    const core: any = await m.NObjParseNext(text, schema, { profile: 'core-0.1' })
    console.log(`${name.padEnd(18)} full=${JSON.stringify(full)?.slice(0, 78)}  core=${JSON.stringify(core)?.slice(0, 60)}`)
  }
}
void main()
