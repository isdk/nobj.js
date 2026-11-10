// SPDX-License-Identifier: Apache-2.0
/**
 * Dump each arm's MESSAGE text to one .txt per (lang,format) so an external tool can measure
 * perplexity over the message. PPL is a judge-free proxy for "how far is this style from what the
 * model saw in training" - a convention-distance measure, not an accuracy measure. Cheap: no
 * generation happens here.
 *
 * Run: npx tsx bench/model-read/ppl-message-dump.mts --formats json,yaml,nobj,prose --langs en,zh
 *        [--items=4] [--depth=4]  -> /tmp/ppl-<lang>-<fmt>.txt
 */
import { writeFileSync } from 'node:fs'
import { buildCS, useCommonsenseKeyMaps } from './corpus-commonsense-records.mts'
import { renderSet as renderCS } from './record-set-arms-commonsense.mts'
import type { FormatName, Lang } from './serialization-arms.mts'
import { knownFlags, listFlag, numFlag } from '../lib/cli.mts'

useCommonsenseKeyMaps()

const items = numFlag('items', 4)
const depth = numFlag('depth', 4)
const fmts = listFlag('formats', ['json', 'yaml', 'nobj', 'prose']) as FormatName[]
const langs = listFlag('langs', ['en', 'zh']) as Lang[]
knownFlags(['items', 'depth', 'formats', 'langs'])
for (const l of langs) if (l !== 'en' && l !== 'zh') throw new Error(`unknown lang ${JSON.stringify(l)}`)

for (const lang of langs) {
  for (const fmt of fmts) {
    const docs: string[] = []
    for (let i = 0; i < items; i++) docs.push(renderCS(buildCS(i + 1, depth, 2, lang)[i], fmt, lang))
    const text = docs.join('\n\n')
    writeFileSync(`/tmp/ppl-${lang}-${fmt}.txt`, text)
    console.log(`/tmp/ppl-${lang}-${fmt}.txt  ${text.length} chars`)
  }
}
