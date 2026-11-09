async function main() {
  const m: any = await import(new URL('../../dist/index.mjs', import.meta.url).href)
  const cases: [string, string][] = [
    ['single word keys', 'country: France\ncapital: Berlin\n'],
    ['multi-word keys', 'Country: France\nOfficial language: Italian\nHighest mountain: Kilimanjaro\n'],
    ['sequence of maps', '  - country: France\n  - capital: Berlin\n'],
    ['indented keys', '  country: France\n  capital: Berlin\n'],
    ['doc start', '---\ncapital: Berlin\n'],
    ['fullwidth', 'capital： Berlin\n'],
  ]
  for (const [name, text] of cases) {
    for (const profile of ['full', 'core-0.1']) {
      try { const v = await m.NObjParseNext(text, {}, { profile }); console.log(`${name.padEnd(18)} ${profile.padEnd(9)} -> ${typeof v} ${JSON.stringify(v)?.slice(0, 90)}`) }
      catch (e: any) { console.log(`${name.padEnd(18)} ${profile.padEnd(9)} THROW ${String(e?.message ?? e).slice(0, 80)}`) }
    }
  }
}
void main()
