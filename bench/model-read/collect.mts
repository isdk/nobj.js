// SPDX-License-Identifier: Apache-2.0
/**
 * Read-side collector: the model READS a serialized record and answers fixed questions about it.
 * Judge-free scoring (bench/lib/answer-score.mts), one row per call, raw text always stored.
 *
 * See README.md for the protocol clauses (canary/floor tier, constant answer format, greedy
 * protocol block, paired design).
 *
 * Run: npx tsx bench/model-read/collect.mts --base-url http://127.0.0.1:8080/v1 --model <id> \
 *        --formats yaml,json,nobj --depths 1,4,7 --items 2 --facts 8 --lang en \
 *        --out bench/model-read/out/pilot.jsonl
 *      --smoke prints one prompt per arm and calls nothing.
 */
import { answerOf, buildItems, QUESTIONS_ZH, type PayloadItem } from './corpus-synthetic.mts'
import { bindQuestions, buildRecordSets, renderSet } from './corpus-near-miss-records.mts'
import { buildCS, type CSRecordSet, useCommonsenseKeyMaps, type QStyle } from './corpus-commonsense-records.mts'
import { buildRelations } from './corpus-relations.mts'
import { renderSet as renderCS } from './record-set-arms-commonsense.mts'
import { FORMATS, questions, render, type FormatName, type Lang } from './serialization-arms.mts'
import { provenance } from '../lib/gguf-metadata.mts'
import { grade } from '../lib/answer-score.mts'
import { slope, wilson } from '../lib/stats.mts'
import { printTable } from '../lib/table.mts'
import { describeExisting, writeRows } from '../lib/jsonl.mts'
import { codeProvenance, collectGate, serialisable, type SerialisableProvenance } from '../../conformance/provenance.ts'
import { chatClient, withServer } from '../lib/llm.mts'
import { NO_THINK, SAMPLING, samplingFor, type SamplingBlock } from '../lib/sampling.mts'
import { flag, hasFlag, knownFlags, listFlag, numFlag } from '../lib/cli.mts'

// the key-style arms take their key maps from the corpus; without them `nobj_verbose` silently
// measures the renderer's `${key}_value` fallback (RESULTS.md bug #6)
useCommonsenseKeyMaps()

interface Cfg {
  baseUrl: string
  models: string[]
  formats: FormatName[]
  depths: number[]
  items: number
  records: number
  facts: number
  lang: Lang
  out: string
  maxTokens: number
  smoke: boolean
  /** flat, no decoys: the tier's unstructured reading floor, measured before the contrast */
  floor: boolean
  corpus: 'synthetic' | 'cs' | 'rel'
  qstyle: QStyle
  /** no message at all: measures how much of the accuracy is prior knowledge, not reading */
  leak: boolean
  blocks: SamplingBlock[]
  repeat: number
  gguf?: string
}

const KNOWN = [
  'base-url', 'models', 'model', 'formats', 'depths', 'items', 'records', 'facts', 'lang', 'out',
  'max-tokens', 'smoke', 'floor', 'corpus', 'qstyle', 'leak', 'blocks', 'repeat', 'gguf',
]

function readCfg(): Cfg {
  return {
    baseUrl: flag('base-url', process.env.BENCH_BASE_URL ?? 'http://127.0.0.1:8080/v1'),
    models: flag('models', flag('model', process.env.BENCH_MODEL ?? '')).split(',').filter(Boolean),
    formats: listFlag('formats', FORMATS) as FormatName[],
    depths: listFlag('depths', ['1', '4', '7']).map(Number).filter(Boolean),
    items: numFlag('items', 2),
    records: numFlag('records', 1),
    facts: numFlag('facts', 8),
    lang: flag('lang', 'en') as Lang,
    out: flag('out', 'bench/model-read/out/pilot.jsonl'),
    maxTokens: numFlag('max-tokens', 800),
    smoke: hasFlag('smoke'),
    floor: hasFlag('floor'),
    corpus: flag('corpus', 'synthetic') as 'synthetic' | 'cs' | 'rel',
    qstyle: flag('qstyle', 'natural') as QStyle,
    leak: hasFlag('leak'),
    blocks: listFlag('blocks', ['protocol']) as SamplingBlock[],
    repeat: numFlag('repeat', 1),
    gguf: flag('gguf', '') || undefined,
  }
}

function systemPrompt(lang: Lang, corpus: Cfg['corpus'] = 'synthetic'): string {
  // The relation corpus must NOT describe the row convention: "each line gives a person and then that
  // person's manager" would make the device between the two names redundant, and the device is the
  // treatment. The question carries the relation type; the line has to carry its direction.
  if (corpus === 'rel')
    return lang === 'zh'
      ? '你将看到一条列出若干人物的消息。然后回答后面的问题。每个问题一行，严格按 `Q<编号>: <值>` 的格式作答。不要解释，不要复述消息。'
      : 'You will be given a message that lists people. Then answer the questions. Reply with one line per question, exactly `Q<n>: <value>`. Do not explain and do not restate the message.'
  return lang === 'zh'
    ? '你将看到一条描述若干订单记录的消息。然后回答后面的问题。每个问题一行，严格按 `Q<编号>: <值>` 的格式作答。不要解释，不要复述消息。'
    : 'You will be given a message describing one or more order records. Then answer the questions. Reply with one line per question, exactly `Q<n>: <value>`. Do not explain and do not restate the message.'
}

function qaOf(item: PayloadItem, set: ReturnType<typeof buildRecordSets>[number] | null, lang: Lang): { q: string; expected: string }[] {
  if (set) return bindQuestions(set, lang)
  const qs = questions(item, lang, QUESTIONS_ZH)
  return item.leaves.map((l, k) => ({ q: qs[k].replace(/^Q\d+:\s*/, ''), expected: answerOf(l) }))
}

/** `bench/model-read` is the prompt/serialization side of C1: the arm text is generated from `src/`.
 *  An uncommitted serializer means the paper would be quoting a variable no one can check out. */
const SCORER = ['bench/model-read', 'src']
let CODE: SerialisableProvenance | null = null

interface Row {
  /** which code serialized the arm and built the question: a paper variable, pinned at collection */
  code?: SerialisableProvenance
  ts: string
  model: string
  lang: Lang
  arm: string
  corpus: string
  qstyle?: QStyle
  questions: string[]
  block: SamplingBlock
  rep: number
  sampling: Record<string, number>
  prov: unknown
  item: number
  depth: number
  format: string
  facts: number
  msg_chars: number
  prompt_chars: number
  expected: string[]
  got: boolean[]
  correct: number
  missing: number
  accuracy: number
  ms: number
  error?: string
  finish?: string | null
  truncated?: boolean
  reasoning_chars?: number
  raw: string
}

/** accuracy of one (format, depth) cell per sampling block, kept separate on purpose: the replicate
 *  block exists only to measure the noise floor, and must never be pooled with the protocol block. */
type Cells = Record<string, Record<string, number[]>>
const cellKey = (block: SamplingBlock, depth: number) => `${block}|${depth}`

async function runGrid(cfg: Cfg, model: string, rows: Row[], client: ReturnType<typeof chatClient>) {
  const prov = cfg.gguf ? provenance(cfg.gguf) : null
  // every row carries the serving configuration it was produced under (context size moves results)
  const server = await client.serverProps()
  const cells: Cells = {}
  let n = 0
  for (const depth of cfg.depths) {
    for (let i = 0; i < cfg.items; i++) {
      // one item per index: buildItems(i+1,...)[i] so two payloads in a run are not the same payload
      // (pseudo-replication, see ISSUES)
      const item = buildItems(i + 1, depth, undefined, cfg.facts)[i]
      const set = cfg.records > 1 ? buildRecordSets(i + 1, depth, cfg.records - 1, cfg.facts)[i] : null
      // the relation corpus is one small set per prompt: the treatment is a device between two names,
      // and depth/nesting would only add a second variable to it
      const cs: CSRecordSet | null =
        cfg.corpus === 'cs'
          ? buildCS(i + 1, depth, cfg.records - 1, cfg.lang, cfg.qstyle)[i] ?? null
          : cfg.corpus === 'rel'
            ? buildRelations(cfg.records, cfg.lang)
            : null
      const qa = cs ? cs.questions.map(x => ({ q: x.q, expected: x.expected })) : qaOf(item, set, cfg.lang)
      const expected = qa.map(x => x.expected)

      for (const fmt of cfg.formats) {
        for (const block of cfg.blocks) {
          for (let rep = 0; rep < (block === 'replicate' ? cfg.repeat : 1); rep++) {
            const msg = cfg.leak
              ? (cfg.lang === 'zh' ? '（没有提供消息）' : '(no message provided)')
              : cs
                ? renderCS(cs, fmt, cfg.lang)
                : set
                  ? renderSet(set, fmt, cfg.lang)
                  : render(item, fmt, cfg.lang)
            const qtext = [
              cfg.lang === 'zh' ? '消息：' : 'MESSAGE:', msg, '',
              cfg.lang === 'zh' ? '问题：' : 'QUESTIONS:',
              ...qa.map((x, k) => `Q${k + 1}: ${x.q}`),
            ].join('\n')
            if (cfg.smoke) {
              console.log(`--- prompt (${fmt}, depth ${depth}) ---\n${systemPrompt(cfg.lang, cfg.corpus)}\n\n${qtext}\n--- end ---\n`)
              continue
            }
            const t0 = Date.now()
            const r = await client.chat({
              model,
              messages: [{ role: 'system', content: systemPrompt(cfg.lang, cfg.corpus) }, { role: 'user', content: qtext }],
              max_tokens: cfg.maxTokens,
              stream: false,
              ...NO_THINK,
              ...samplingFor(block, rep),
            })
            const g = grade(expected, r.text)
            const accuracy = g.correct / expected.length
            rows.push({
              ts: new Date().toISOString(),
              model,
              lang: cfg.lang,
              arm: cfg.leak ? 'leak' : cs ? (cfg.corpus === 'rel' ? 'rel' : 'cs') : set ? 'bind' : 'single',
              corpus: cfg.corpus,
              qstyle: cs ? cfg.qstyle : undefined,
              questions: qa.map(x => x.q), // audit: what was actually asked
              block,
              rep,
              sampling: SAMPLING[block],
              prov: withServer(prov, server),
              code: CODE ?? undefined,
              item: i,
              depth,
              format: fmt,
              facts: expected.length,
              msg_chars: msg.length,
              prompt_chars: qtext.length,
              expected,
              got: g.hits,
              correct: g.correct,
              missing: g.missing,
              accuracy,
              ms: Date.now() - t0,
              error: r.error,
              finish: r.finish ?? null,
              truncated: r.finish === 'length',
              reasoning_chars: r.reasoningChars ?? 0,
              raw: r.error ? '' : r.text,
            })
            ;((cells[fmt] ??= {})[cellKey(block, depth)] ??= []).push(accuracy)
            n++
            process.stdout.write(`[${String(n).padStart(3)}] ${fmt.padEnd(11)} d=${depth} ${block}${rep ? `#${rep}` : ''} acc=${(accuracy * 100).toFixed(1)}% chars=${msg.length} ${Date.now() - t0}ms${r.error ? ` ERROR ${r.error.slice(0, 60)}` : ''}\n`)
          }
        }
      }
    }
  }

  const cell = (f: string, d: number, block: SamplingBlock) => cells[f]?.[cellKey(block, d)] ?? []
  const acc = (f: string, d: number, block: SamplingBlock = 'protocol') => {
    const a = cell(f, d, block)
    return a.length ? a.reduce((x, y) => x + y, 0) / a.length : Number.NaN
  }
  /** one observation per item, so n = items, not facts: facts within an item are not independent */
  const interval = (f: string, d: number) => {
    const a = cell(f, d, 'protocol')
    if (!a.length) return ''
    const { p, hw } = wilson(acc(f, d), a.length)
    return `${(100 * p).toFixed(1)}±${(100 * hw).toFixed(1)}`
  }
  const noise = () => {
    // within-cell SD of the replicate block = the noise floor any format difference has to beat
    const all: number[] = []
    for (const f of cfg.formats) {
      for (const d of cfg.depths) {
        const a = cell(f, d, 'replicate')
        if (a.length > 1) {
          const m = a.reduce((x, y) => x + y, 0) / a.length
          all.push(Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1)))
        }
      }
    }
    return all.length ? (all.reduce((x, y) => x + y, 0) / all.length) * 100 : Number.NaN
  }

  console.log(`\n=== ${model} — accuracy by format x depth (facts=${cfg.facts}, items=${cfg.items}, records=${cfg.records}, lang=${cfg.lang}) ===`)
  const table = [['format', ...cfg.depths.map(d => `d${d} [95%CI]`), 'mean', 'slope pp/level', 'miss%', 'chars']]
  for (const f of cfg.formats) {
    const ys = cfg.depths.map(d => acc(f, d) * 100)
    const mine = rows.filter(r => r.model === model && r.format === f)
    const chars = mine.map(r => r.msg_chars)
    const miss = mine.length ? (mine.reduce((a, r) => a + r.missing / r.facts, 0) / mine.length) * 100 : Number.NaN
    table.push([
      f,
      ...cfg.depths.map(d => `${ys[cfg.depths.indexOf(d)].toFixed(1)}% [${interval(f, d)}]`),
      `${(ys.reduce((a, b) => a + b, 0) / ys.length).toFixed(1)}%`,
      (slope(cfg.depths, ys) ?? Number.NaN).toFixed(2),
      miss.toFixed(1),
      (chars.reduce((a, b) => a + b, 0) / (chars.length || 1)).toFixed(0),
    ])
  }
  console.log(printTable(table))
  const sigma = noise()
  if (!Number.isNaN(sigma)) {
    console.log(`noise floor (mean within-cell SD of the replicate block): ${sigma.toFixed(1)} pp — differences below ~2x this are not reportable`)
  }
  return { cells, acc, noise: sigma }
}

async function main() {
  const cfg = readCfg()
  knownFlags(KNOWN)
  for (const b of cfg.blocks) {
    if (!(b in SAMPLING)) throw new Error(`unknown sampling block: ${b} (known: ${Object.keys(SAMPLING).join(', ')})`)
  }

  if (cfg.smoke) {
    // Smoke = "show me the prompt for every arm I asked for", so keep the requested formats but
    // shrink the grid. It used to force yaml_hazard/depth 3, i.e. it dumped a prompt for an arm
    // nobody asked about.
    cfg.items = 1
    cfg.records = Math.min(cfg.records, 1)
    cfg.depths = cfg.depths.slice(0, 1)
  }
  // after the smoke branch: a printed prompt cites nothing, a collected run does
  if (!cfg.smoke && collectGate({ scorer: SCORER, argv: process.argv.slice(2) })) process.exit(1)
  CODE = serialisable(codeProvenance({ scorer: SCORER }))
  const client = chatClient(cfg.baseUrl)
  // Smoke must not need a running server: no /v1/models call.
  const models = cfg.models.length ? cfg.models : cfg.smoke ? ['(smoke)'] : await client.listModels()
  if (!models.length) throw new Error('no models served and --models not given')

  const rows: Row[] = []
  const summary: { model: string; floor: number | null; slopes: Record<string, number | null>; mean: Record<string, number>; noise: number }[] = []

  for (const model of models) {
    // floor arm: flat, no decoys, one record — the tier's unstructured reading floor. If this is
    // already low, the tier cannot support a format comparison at all.
    let floorAcc: number | null = null
    if (cfg.floor && !cfg.smoke) {
      const saved = { depths: cfg.depths, records: cfg.records, formats: cfg.formats }
      cfg.depths = [1]
      cfg.records = 1
      cfg.formats = ['nobj']
      const r = await runGrid(cfg, model, rows, client)
      floorAcc = r.acc('nobj', 1)
      Object.assign(cfg, saved)
      console.log(`\n>>> floor arm (${model}): flat-list accuracy = ${(floorAcc * 100).toFixed(1)}%  ${floorAcc < 0.75 ? '<<< tier NOT usable for format contrast (floor too low)' : floorAcc > 0.985 ? '<<< tier SATURATES on this task (need harder payload)' : ''}\n`)
    }

    const r = await runGrid(cfg, model, rows, client)
    const slopes: Record<string, number | null> = {}
    const mean: Record<string, number> = {}
    for (const f of cfg.formats) {
      const ys = cfg.depths.map(d => r.acc(f, d) * 100)
      slopes[f] = slope(cfg.depths, ys)
      mean[f] = ys.reduce((a, b) => a + b, 0) / ys.length
    }
    summary.push({ model, floor: floorAcc, slopes, mean, noise: r.noise })
  }

  if (cfg.smoke) {
    // Never write in smoke mode. A 0-row JSONL at the default --out path would silently replace
    // the previous run's evidence, and the empty summary table would be read as a measurement.
    console.log('\nsmoke: prompts printed above; no model calls, nothing written.')
    return
  }

  const prior = describeExisting(cfg.out)
  if (prior) console.log(`\nreplacing previous run: ${prior}`)
  writeRows(cfg.out, rows)
  console.log(`\nwrote ${rows.length} rows -> ${cfg.out}`)

  if (summary.length > 1) {
    console.log('\n=== tier comparison: depth slope (pp per added level; more negative = worse) ===')
    const table = [['model', 'floor', 'noise pp', ...cfg.formats.map(f => `${f} slope`), ...cfg.formats.map(f => `${f} mean%`)]]
    for (const s of summary) {
      table.push([
        s.model,
        s.floor === null ? '-' : `${(s.floor * 100).toFixed(0)}%`,
        Number.isNaN(s.noise) ? '-' : s.noise.toFixed(1),
        ...cfg.formats.map(f => (s.slopes[f] ?? Number.NaN).toFixed(2)),
        ...cfg.formats.map(f => s.mean[f].toFixed(1)),
      ])
    }
    console.log(printTable(table))
    console.log('\nspread (max-min mean, pp):')
    for (const s of summary) {
      const ms = cfg.formats.map(f => s.mean[f])
      console.log(`  ${s.model}: ${(Math.max(...ms) - Math.min(...ms)).toFixed(1)}`)
    }
  }
  console.log('\nconfound note: answer format (`Q<n>: value`) is held constant across arms; see README for the free-answer arm.')
}

void main().catch(e => {
  console.error(e instanceof Error ? e.message : e)
  process.exit(1)
})
