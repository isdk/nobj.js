async function main() {
  const m: any = await import(new URL('../../dist/index.mjs', import.meta.url).href)
  const cases: [string, string][] = [
    ['bare fence', '```\nCapital: Berlin\n```'],
    ['json tag', '```json\nCapital: Berlin\n```'],
    ['entity tag', '```france\nCapital: Berlin\n```'],
    ['pseudo json', '{ Capital: Berlin, Country: France }'],
    ['yaml tag', '```yaml\nCapital: Berlin\n```'],
  ]
  for (const [name, text] of cases) {
    const v: any = await m.NObjParseNext(text, { type: 'object', properties: { Capital: { type: 'string' }, Country: { type: 'string' } } }, { profile: 'full' })
    console.log(`${name.padEnd(14)} -> ${JSON.stringify(v)?.slice(0, 90)}`)
  }
}
void main()
