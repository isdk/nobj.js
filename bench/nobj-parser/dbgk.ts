import { normalizeKeyName, keyPatternsOf, getObjectKeyRegex, isKeyMatch } from '../../src/nobj-parse.ts'
const line = '* **key_content (关键内容点):**'
console.log('norm:', JSON.stringify(normalizeKeyName('key_content')))
console.log('patterns:', JSON.stringify(keyPatternsOf('key_content')))
for (const p of keyPatternsOf('key_content')) console.log(`  ${p} -> ${getObjectKeyRegex(p).test(line)}  src=${getObjectKeyRegex(p).source.slice(0, 120)}`)
console.log('literal:', isKeyMatch(line, 'key_content'))
console.log('camel:', keyPatternsOf('officialLanguage'), JSON.stringify(keyPatternsOf('official_language', 'Official language')))
for (const p of keyPatternsOf('official_language', 'Official language')) for (const l of ['officialLanguage: Italian', 'Official  language: Italian', 'OFFICIAL-LANGUAGE: Italian', 'official_language: Italian']) console.log(`  ${p} vs ${JSON.stringify(l)} -> ${getObjectKeyRegex(p).test(l)}`)
