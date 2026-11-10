// SPDX-License-Identifier: Apache-2.0
// Reader-suite self test (no GPU): synthetic model-like outputs with known gold fields.
// Run this before spending GPU time: a reader bug would silently become a "result".
//   npx tsx bench/model-write/reader-selftest.mts
import { READERS, rawPresence } from './readers.mts'
import { isCorrect } from '../lib/answer-score.mts'

const GOLD: Record<string, string> = {
  capital: 'Berlin', language: 'Italian', currency: '0644', flag: 'no', continent: 'yes', animal: 'null',
}

const SHAPES: { name: string; text: string }[] = [
  { name: 'clean_json', text: JSON.stringify(GOLD, null, 2) },
  { name: 'pseudo_json', text: `{ capital: Berlin, language: "Italian", currency: "0644", flag: "no", }` },
  { name: 'md_bullets', text: '- capital: Berlin\n- language: Italian\n- currency: 0644\n- flag: no\n- continent: yes\n- animal: null' },
  { name: 'plain_lines', text: 'capital: Berlin\nlanguage: Italian\ncurrency: 0644\nflag: no\ncontinent: yes\nanimal: null' },
  { name: 'yaml_doc', text: '---\ncapital: Berlin\nlanguage: Italian\ncurrency: 0644\nflag: no\ncontinent: yes\nanimal: null\n' },
  { name: 'fenced_json', text: 'Here you go:\n```json\n' + JSON.stringify(GOLD) + '\n```\nDone.' },
  { name: 'wrapped', text: 'record:\n  capital: Berlin\n  language: Italian\n  currency: 0644\n  flag: no\n  continent: yes\n  animal: null' },
  { name: 'md_table', text: '| field | value |\n|---|---|\n| capital | Berlin |\n| language | Italian |\n| currency | 0644 |\n| flag | no |' },
  { name: 'prose', text: 'The capital is Berlin and the language is Italian. The currency is 0644 and the flag is no.' },
  { name: 'broken_json', text: '{ "capital": "Berlin", "language": "Italian"' },
  { name: 'fullwidth', text: 'capital： Berlin\nlanguage： Italian\ncurrency： 0644\nflag： no' },
  { name: 'quoted_vals', text: 'capital: "Berlin"\nlanguage: \'Italian\'\ncurrency: "0644"\nflag: "no"' },
]

async function main() {
  const cols = ['raw', ...READERS.map(r => r.name)]
  console.log(`shape         | ${cols.map(c => c.padStart(11)).join(' | ')}`)
  for (const sh of SHAPES) {
    const cells: string[] = []
    const present = Object.values(GOLD).filter(g => rawPresence(g, sh.text)).length
    cells.push(`${present}/${Object.keys(GOLD).length}`)
    for (const r of READERS) {
      // schema-less on purpose: the shapes test text-level tolerance. The schema path is exercised
      // by report.mts, which passes the contract the prompt was built from.
      const res = await r.read(sh.text, { schema: {} })
      if (!res.map) { cells.push(`FAIL(${(res.error ?? '?').slice(0, 400).replace(/\n/g, ' | ')})`); continue }
      let hit = 0
      let wrong = 0
      for (const [k, g] of Object.entries(GOLD)) {
        const got = res.map[k]
        if (got === undefined) continue
        if (isCorrect(g, got)) hit++; else wrong++
      }
      cells.push(`${hit}/${wrong}`)
    }
    console.log(`${sh.name.padEnd(13)} | ${cells.map(c => c.padStart(11)).join(' | ')}`)
  }
  console.log('\nraw = value appears somewhere in the text (upper bound for any reader)')
  console.log('cell = hit/wrong  (fields recovered correctly / recovered with a wrong value)')
  console.log('FAIL = reader produced no fields at all')
}

void main().catch(e => {
  console.error(e instanceof Error ? e.message : e)
  process.exit(1)
})
