async function main() {
  const m: any = await import(new URL('../../dist/index.mjs', import.meta.url).href)
  const schema = { type: 'object', properties: { official_language: { type: 'string' }, capital: { type: 'string' } } }
  const outs: [string, string][] = [
    ['model writes canonical', 'official_language: Italian\ncapital: Berlin'],
    ['model writes display', 'Official language: Italian\nCapital: Berlin'],
    ['model writes Title_Case', 'Official_Language: Italian\nCapital: Berlin'],
    ['model writes CamelCase', 'officialLanguage: Italian\nCapital: Berlin'],
    ['model writes spaced lower', 'official language: Italian\nCapital: Berlin'],
  ]
  for (const [name, text] of outs) {
    const v: any = await m.NObjParseNext(text, schema, { profile: 'full' })
    console.log(`${name.padEnd(24)} -> ${JSON.stringify(v)?.slice(0, 90)}`)
  }
  const str = await m.stringifyNObj({ official_language: 'Italian', capital: 'Berlin' }, schema, {})
  console.log(`stringifyNObj           -> ${JSON.stringify(str)}`)
}
void main()
