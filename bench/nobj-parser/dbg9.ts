async function main() {
  const m: any = await import(new URL('../../dist/index.mjs', import.meta.url).href)
  const schema = { type: 'object', properties: { capital: { type: 'string', name: 'Capital' }, language: { type: 'string', name: 'Official language' } } }
  for (const [name, text] of [
    ['both display names', 'Capital: Berlin\nOfficial language: Italian'],
    ['model used canonical for 2nd', 'Capital: Berlin\nlanguage: Italian'],
    ['undeclared key line', 'Capital: Berlin\nregion: Corsica\nOfficial language: Italian'],
  ] as [string, string][]) {
    console.log(`${name.padEnd(26)} -> ${JSON.stringify(await m.NObjParseNext(text, schema, { profile: 'full' }))}`)
  }
}
void main()
