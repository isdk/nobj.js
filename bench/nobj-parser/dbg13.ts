async function main() {
  const m: any = await import(new URL('../../dist/index.mjs', import.meta.url).href)
  const schema = { type: 'object', properties: { note: { type: 'string' }, region: { type: 'string' }, n: { type: 'integer' } } }
  const cases: [string, string][] = [
    ['stringify of multiline value', m.stringifyNObj({ note: 'water boils here and the delegation arrived on 14 March and stayed', region: 'Corsica' }, schema, { profile: 'full' })],
    ['model wrap, unquoted', 'note: water boils here and the delegation arrived on 14 March and stayed\nregion: Corsica'],
    ['quoted wrap', 'note: "water boils here and the delegation arrived on 14 March and stayed"\nregion: Corsica'],
    ['indented continuation', 'note: water boils here and the delegation arrived on 14 March and stayed\n  continued here\nregion: Corsica'],
    ['non-string open field', 'n: 12\nregion: Corsica'],
  ]
  for (const [name, text] of cases) {
    const v: any = await m.NObjParseNext(text, schema, { profile: 'full' })
    const round = typeof text === 'string' && name.startsWith('stringify')
    console.log(`[${name}]`)
    console.log('  text:  ' + JSON.stringify(text))
    console.log('  parsed:' + JSON.stringify(v))
    if (round) console.log('  roundtrip-stable: ' + (JSON.stringify(v) === JSON.stringify({ note: 'water boils here and the delegation arrived on 14 March and stayed', region: 'Corsica' })))
  }
}
void main()
