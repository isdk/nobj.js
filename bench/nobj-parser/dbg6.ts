async function main() {
  const m: any = await import(new URL('../../dist/index.mjs', import.meta.url).href)
  const props = ['Continent', 'Postal', 'Contact', 'Code', 'Count'].map(k => [k, { type: 'string' }])
  const schema = { type: 'object', properties: Object.fromEntries(props) }
  const lines = ['Continent: yes', 'Postal: 0644', 'Contact: null', 'Code: N/A', 'Count: 119']
  for (let n = 1; n <= lines.length; n++) {
    const v: any = await m.NObjParseNext(lines.slice(0, n).join('\n') + '\n', schema, { profile: 'full' })
    console.log(`${lines[n - 1].padEnd(16)} -> ${JSON.stringify(v)}`)
  }
  const fenced = '```france\n' + lines.join('\n') + '\n```'
  console.log(`fenced whole      -> ${JSON.stringify(await m.NObjParseNext(fenced, schema, { profile: 'full' }))}`)
  const wrapped = 'Continent: yes\nPostal: 0644\nNote: water boils\nat 78 degrees here\n'
  const s2 = { type: 'object', properties: Object.fromEntries([...props, ['Note', { type: 'string' }]]) }
  console.log(`wrapped long value-> ${JSON.stringify(await m.NObjParseNext(wrapped, s2, { profile: 'full' }))}`)
}
void main()
