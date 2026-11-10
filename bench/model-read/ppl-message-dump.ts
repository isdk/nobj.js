// SPDX-License-Identifier: Apache-2.0
// Dump each arm's MESSAGE text to one .txt per (lang,format) so an external tool can measure
// perplexity. PPL over the message = "how far is this style from what the model saw in training",
// a judge-free proxy for convention distance. Cheap: no generation.
import { writeFileSync } from 'node:fs'
import { buildCS, CS_ABBREV, CS_CAMEL, CS_CJKSTACK, CS_OPAQUE, CS_PINYIN, CS_RARE, CS_VERBOSE } from './corpus-commonsense-records'
import { renderSet as renderCS } from './record-set-arms-commonsense'
import { setKeyMap, setVerboseKeys } from './serialization-arms'

const arg = (name: string, dflt: string): string => {
  const i = process.argv.indexOf(name)
  if (i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--')) return process.argv[i + 1]
  const eq = process.argv.find(a => a.startsWith(`${name}=`))
  return eq ? eq.split('=').slice(1).join('=') : dflt
}
const items = Number(arg('--items', '4'))
const depth = Number(arg('--depth', '4'))
const fmts = arg('--formats', 'json,yaml,nobj,prose').split(',')
const langs = arg('--langs', 'en,zh').split(',') as ('en' | 'zh')[]
setVerboseKeys(k => CS_VERBOSE[k] ?? `${k}_value`)
for (const [arm, map] of [['abbrev', CS_ABBREV], ['opaque', CS_OPAQUE], ['camel', CS_CAMEL], ['rare', CS_RARE], ['pinyin', CS_PINYIN], ['cjkstack', CS_CJKSTACK]] as const) setKeyMap(arm, k => map[k] ?? k)
for (const lang of langs) for (const fmt of fmts) {
  const docs: string[] = []
  for (let i = 0; i < items; i++) docs.push(renderCS(buildCS(i + 1, depth, 2, lang)[i], fmt as never, lang))
  writeFileSync(`/tmp/ppl-${lang}-${fmt}.txt`, docs.join('\n\n'))
  console.log(`/tmp/ppl-${lang}-${fmt}.txt  ${docs.join('\n\n').length} chars`)
}
