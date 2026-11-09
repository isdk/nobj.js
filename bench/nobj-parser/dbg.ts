import { readFileSync } from 'node:fs'
import { READERS } from './readers.ts'
async function main() {
  const rows = readFileSync('out/writer-1b.jsonl', 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l))
  for (const [arm, corpus] of [['freeform', 'hazard'], ['nobj', 'plain'], ['yaml', 'hazard']] as [string, string][]) {
    const r = rows.find(x => x.arm === arm && x.corpus === corpus)
    console.log(`\n########## arm=${arm} corpus=${corpus} ##########\n${r.raw.slice(0, 200)}`)
    for (const rd of READERS.filter(x => ['yaml', 'nobj', 'json_strict'].includes(x.name))) {
      const res = await rd.read(r.raw)
      console.log(`  ${rd.name}: ${res.map ? Object.keys(res.map).length + ' fields' : 'FAIL ' + (res.error ?? '').slice(0, 160)}`)
    }
  }
}
void main()
