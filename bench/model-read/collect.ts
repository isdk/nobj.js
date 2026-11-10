// SPDX-License-Identifier: Apache-2.0
// Read-side comprehension pilot: same facts, different serialization, judge-free QA scoring.
// See README.md for the protocol clauses (canary tier, constant answer format, temperature 0).

import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { answerOf, buildItems, FACTS, type PayloadItem } from './corpus-synthetic'
import { bindQuestions, buildRecordSets, renderSet } from './corpus-near-miss-records'
import { buildCS, CS_ABBREV, CS_CAMEL, CS_CJKSTACK, CS_OPAQUE, CS_PINYIN, CS_RARE, CS_VERBOSE, type QStyle } from './corpus-commonsense-records'
import { renderSet as renderCS } from './record-set-arms-commonsense'
import { FORMATS, questions, render, setKeyMap, setVerboseKeys, type FormatName, type Lang } from './serialization-arms'
// key-style arms need the corpus's key maps; without these calls `nobj_verbose` silently used the
// render.ts fallback `${key}_value` (i.e. it was a SUFFIX arm, not a self-explanatory-name arm).
setVerboseKeys(k => CS_VERBOSE[k] ?? `${k}_value`)
for (const [arm, map] of [['abbrev', CS_ABBREV], ['opaque', CS_OPAQUE], ['camel', CS_CAMEL], ['rare', CS_RARE], ['pinyin', CS_PINYIN], ['cjkstack', CS_CJKSTACK]] as const) setKeyMap(arm, k => map[k] ?? k)
import { provenance } from '../lib/gguf-metadata'
import { grade } from '../lib/answer-score'

const QUESTIONS_ZH: Record<string, string> = {
  customer_name: '客户姓名是谁？',
  order_id: '订单号是多少？',
  total: '总金额是多少？',
  units: '有多少件？',
  shipped: '发货了吗？',
  ship_date: '发货日期是哪天？',
  carrier: '使用哪家承运商？',
  note: '备注写了什么？',
  invoice_no: '发票号是多少？',
  currency: '使用哪种币种？',
  weight_kg: '重量是多少公斤？',
  eta: '预计到达日期是哪天？',
  warehouse: '在哪个仓库？',
  payment_terms: '付款条件是什么？',
  contact: '联系人是谁？',
  priority: '优先级是哪一档？',
  damaged: '有多少件破损？',
  region: '目的地区域是哪里？',
}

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
  floor: boolean
  corpus: 'synthetic' | 'cs'
  qstyle: QStyle
  leak: boolean
  blocks: SamplingBlock[]
  repeat: number
  gguf?: string
}

/**
 * Sampling policy is a protocol decision, not a model detail. Two blocks:
 *  - protocol  : greedy. identical for every tier. primary condition; isolates format effects
 *  - replicate : one fixed non-zero temperature, identical for every tier, k seeds.
 *                used ONLY to measure the noise floor (within-cell sigma) of each arm
 * 'author recommended' sampling is a third block, but the checkpoints in this lab carry no
 * general.sampling.* keys (see meta.ts) and llama.cpp never applies them anyway -> it has to
 * be supplied explicitly via --author-sampling, with the source recorded.
 */
type SamplingBlock = 'protocol' | 'replicate'
const SAMPLING: Record<SamplingBlock, Record<string, number>> = {
  protocol: { temperature: 0, top_p: 1, seed: 42 },
  replicate: { temperature: 0.7, top_p: 0.8, seed: 1337 },
}

function arg(name: string, dflt: string): string {
  // accept BOTH `--name value` and `--name=value`; the `=` form used to be silently ignored
  const eq = process.argv.find(a => a.startsWith(`--${name}=`))
  if (eq) return eq.slice(name.length + 3)
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : dflt
}
function flag(name: string): boolean {
  return process.argv.includes(`--${name}`)
}

function systemPrompt(lang: Lang): string {
  return lang === 'zh'
    ? '你将看到一条描述若干订单记录的消息。然后回答后面的问题。每个问题一行，严格按 `Q<编号>: <值>` 的格式作答。不要解释，不要复述消息。'
    : 'You will be given a message describing one or more order records. Then answer the questions. Reply with one line per question, exactly `Q<n>: <value>`. Do not explain and do not restate the message.'
}

function qaOf(item: PayloadItem, set: ReturnType<typeof buildRecordSets>[number] | null, lang: Lang): { q: string; expected: string }[] {
  if (set) return bindQuestions(set, lang)
  const qs = questions(item, lang, QUESTIONS_ZH)
  return item.leaves.map((l, k) => ({ q: qs[k].replace(/^Q\d+:\s*/, ''), expected: answerOf(l) }))
}

async function listModels(baseUrl: string): Promise<string[]> {
  const r = await fetch(`${baseUrl}/models`)
  if (!r.ok) throw new Error(`${baseUrl}/models -> HTTP ${r.status}`)
  const j: any = await r.json()
  return (j.data ?? []).map((m: any) => m.id)
}

function chatBody(cfg: Cfg, model: string, messages: { role: string; content: string }[], block: SamplingBlock, rep: number) {
  const sp = { ...SAMPLING[block], ...(block === 'replicate' ? { seed: SAMPLING.replicate.seed + rep } : {}) }
  return {
    model,
    messages,
    max_tokens: cfg.maxTokens,
    stream: false,
    chat_template_kwargs: { enable_thinking: false, thinking: false },
    ...sp,
  }
}

async function chat(cfg: Cfg, body: any): Promise<{ text: string; error?: string }> {
  const key = process.env.BENCH_API_KEY ?? process.env.LLM_API_KEY
  const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}) },
    body: JSON.stringify(body),
  })
  if (!res.ok) return { text: '', error: `HTTP ${res.status}: ${(await res.text()).slice(0, 300)}` }
  const j: any = await res.json()
  return { text: j?.choices?.[0]?.message?.content ?? '' }
}

import { slope } from '../lib/stats' // OLS slope of accuracy over depth (pp per added level)

async function runGrid(cfg: Cfg, model: string, rows: any[]) {
  const provInfo = cfg.gguf ? provenance(cfg.gguf) : null
  const cells: Record<string, Record<string, number[]>> = {}
  let n = 0
  for (const depth of cfg.depths) {
    for (let i = 0; i < cfg.items; i++) {
      const item = buildItems(i + 1, depth, undefined, cfg.facts)[i] // index i, not 0 (see ISSUES: pseudo-replication)
      const set = cfg.records > 1 ? buildRecordSets(i + 1, depth, cfg.records - 1, cfg.facts)[i] : null
      const cs = cfg.corpus === 'cs' ? buildCS(i + 1, depth, cfg.records - 1, cfg.lang, cfg.qstyle)[i] : null
      const qa = cs ? cs.questions.map(x => ({ q: x.q, expected: x.expected })) : qaOf(item, set, cfg.lang)
      const expected = qa.map(x => x.expected)
      for (const fmt of cfg.formats) {
       for (const block of cfg.blocks) {
        for (let rep = 0; rep < (block === 'replicate' ? cfg.repeat : 1); rep++) {
        const msg = cfg.leak ? (cfg.lang === 'zh' ? '（没有提供消息）' : '(no message provided)')
          : cs ? renderCS(cs, fmt, cfg.lang)
          : set ? renderSet(set, fmt, cfg.lang) : render(item, fmt, cfg.lang)
        const qtext = [cfg.lang === 'zh' ? '消息：' : 'MESSAGE:', msg, '', cfg.lang === 'zh' ? '问题：' : 'QUESTIONS:', ...qa.map((x, k) => `Q${k + 1}: ${x.q}`)].join('\n')
        if (cfg.smoke) console.log(`--- prompt (${fmt}, depth ${depth}) ---\n${systemPrompt(cfg.lang)}\n\n${qtext}\n--- end ---\n`)
        const t0 = Date.now()
        const { text, error } = await chat(cfg, chatBody(cfg, model, [{ role: 'system', content: systemPrompt(cfg.lang) }, { role: 'user', content: qtext }], block, rep))
        const g = grade(expected, text)
        rows.push({
          ts: new Date().toISOString(), model, lang: cfg.lang,
          arm: cfg.leak ? 'leak' : cs ? 'cs' : set ? 'bind' : 'single', corpus: cfg.corpus,
          qstyle: cs ? cfg.qstyle : undefined, questions: qa.map(x => x.q), // audit: what was asked
          block, rep, sampling: SAMPLING[block], prov: provInfo,
          item: i, depth, format: fmt, facts: expected.length,
          msg_chars: msg.length, prompt_chars: qtext.length,
          expected, got: g.hits, correct: g.correct, missing: g.missing,
          accuracy: g.correct / expected.length, ms: Date.now() - t0, error,
          raw: error ? '' : text,
        })
        ;((cells[fmt] ??= {})[String(depth)] ??= []).push({ a: g.correct / expected.length, block })
        n++
        process.stdout.write(`[${String(n).padStart(3)}] ${fmt.padEnd(11)} d=${depth} ${block}${rep ? '#' + rep : ''} acc=${(g.correct / expected.length * 100).toFixed(1)}% chars=${msg.length} ${Date.now() - t0}ms${error ? ' ERROR ' + error.slice(0, 60) : ''}\n`)
        }
       }
      }
    }
  }
  const cell = (f: string, d: number, block: SamplingBlock) => (cells[f]?.[String(d)] ?? []).filter(x => x.block === block).map(x => x.a)
  const acc = (f: string, d: number, block: SamplingBlock = 'protocol') => {
    const a = cell(f, d, block)
    return a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN
  }
  const wilson = (f: string, d: number) => {
    const a = cell(f, d, 'protocol')
    const nObs = a.length
    if (!nObs) return ''
    const p = acc(f, d)
    const z = 1.96
    const den = 1 + z * z / nObs
    const c = (p + z * z / (2 * nObs)) / den
    const hw = z * Math.sqrt((p * (1 - p) + z * z / (4 * nObs)) / nObs) / den
    return `${(100 * c).toFixed(1)}±${(100 * hw).toFixed(1)}`
  }
  const noise = () => {
    // within-cell sigma of the replicate block = the noise floor any format difference must beat
    const all: number[] = []
    for (const f of cfg.formats) for (const d of cfg.depths) {
      const a = cell(f, d, 'replicate')
      if (a.length > 1) {
        const m = a.reduce((x, y) => x + y, 0) / a.length
        all.push(Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1)))
      }
    }
    return all.length ? all.reduce((x, y) => x + y, 0) / all.length * 100 : NaN
  }
  console.log(`\n=== ${model} — accuracy by format x depth (facts=${cfg.facts}, items=${cfg.items}, records=${cfg.records}, lang=${cfg.lang}) ===`)
  const table = [['format', ...cfg.depths.map(d => `d${d} [95%CI]`), 'mean', 'slope pp/level', 'miss%', 'chars']]
  for (const f of cfg.formats) {
    const ys = cfg.depths.map(d => acc(f, d) * 100)
    const mine = rows.filter(r => r.model === model && r.format === f)
    const chars = mine.map(r => r.msg_chars)
    const miss = mine.length ? mine.reduce((a, r) => a + r.missing / r.facts, 0) / mine.length * 100 : NaN
    table.push([f, ...cfg.depths.map(d => `${ys[cfg.depths.indexOf(d)].toFixed(1)}% [${wilson(f, d)}]`), (ys.reduce((a, b) => a + b, 0) / ys.length).toFixed(1) + '%',
      (slope(cfg.depths, ys) ?? NaN).toFixed(2), miss.toFixed(1), (chars.reduce((a, b) => a + b, 0) / (chars.length || 1)).toFixed(0)])
  }
  const w = table[0].map((_, i) => Math.max(...table.map(r => String(r[i]).length)))
  for (const r of table) console.log(r.map((c, i) => String(c).padEnd(w[i])).join(' | '))
  if (!Number.isNaN(noise())) console.log(`noise floor (mean within-cell SD of the replicate block): ${noise().toFixed(1)} pp — differences below ~2x this are not reportable`)
  return { cells, acc, noise: noise() }
}

async function main() {
  const cfg: Cfg = {
    baseUrl: arg('base-url', process.env.BENCH_BASE_URL ?? 'http://127.0.0.1:8080/v1'),
    models: arg('models', arg('model', process.env.BENCH_MODEL ?? '')).split(',').filter(Boolean),
    formats: (arg('formats', FORMATS.join(',')).split(',').filter(Boolean) as FormatName[]),
    depths: arg('depths', '1,4,7').split(',').map(Number).filter(Boolean),
    items: Number(arg('items', '2')),
    records: Number(arg('records', '1')),
    facts: Number(arg('facts', '8')),
    lang: (arg('lang', 'en') as Lang),
    out: arg('out', 'bench/model-read/out/pilot.jsonl'),
    maxTokens: Number(arg('max-tokens', '800')),
    smoke: flag('smoke'),
    floor: flag('floor'),
    corpus: (arg('corpus', 'synthetic') as 'synthetic' | 'cs'),
    qstyle: (arg('qstyle', 'natural') as QStyle), // was read but never set -> both arms ran 'natural'
    leak: flag('leak'),
    blocks: (arg('blocks', 'protocol').split(',').filter(Boolean) as SamplingBlock[]),
    repeat: Number(arg('repeat', '1')),
    gguf: arg('gguf', '') || undefined,
  }
  if (cfg.smoke) { cfg.formats = ['yaml_hazard']; cfg.depths = [3]; cfg.items = 1 }
  if (!cfg.models.length) {
    const ms = await listModels(cfg.baseUrl)
    if (!ms.length) throw new Error('no models served and --models not given')
    cfg.models = ms
  }

  const rows: any[] = []
  const summary: { model: string; floor: number | null; slopes: Record<string, number | null>; mean: Record<string, number>; noise: number }[] = []
  for (const model of cfg.models) {
    // floor arm: flat, no decoys, one record — the tier's unstructured reading floor.
    // If this is already low, the tier cannot support a format comparison at all.
    let floorAcc: number | null = null
    if (cfg.floor) {
      const saved = { depths: cfg.depths, records: cfg.records, formats: cfg.formats }
      cfg.depths = [1]; cfg.records = 1; cfg.formats = ['nobj']
      const r = await runGrid(cfg, model, rows)
      floorAcc = r.acc('nobj', 1)
      Object.assign(cfg, saved)
      console.log(`\n>>> floor arm (${model}): flat-list accuracy = ${(floorAcc * 100).toFixed(1)}%  ${floorAcc < 0.75 ? '<<< tier NOT usable for format contrast (floor too low)' : floorAcc > 0.985 ? '<<< tier SATURATES on this task (need harder payload)' : ''}\n`)
    }
    const r = await runGrid(cfg, model, rows)
    const slopes: Record<string, number | null> = {}
    const mean: Record<string, number> = {}
    for (const f of cfg.formats) {
      const ys = cfg.depths.map(d => r.acc(f, d) * 100)
      slopes[f] = slope(cfg.depths, ys)
      mean[f] = ys.reduce((a, b) => a + b, 0) / ys.length
    }
    summary.push({ model, floor: floorAcc, slopes, mean, noise: r.noise })
  }

  mkdirSync(dirname(cfg.out), { recursive: true })
  writeFileSync(cfg.out, rows.map(r => JSON.stringify(r)).join('\n') + '\n')
  console.log(`\nwrote ${rows.length} rows -> ${cfg.out}`)

  if (summary.length > 1) {
    console.log('\n=== tier comparison: depth slope (pp per added level; more negative = worse) ===')
    const table = [['model', 'floor', 'noise pp', ...cfg.formats.map(f => `${f} slope`), ...cfg.formats.map(f => `${f} mean%`)]]
    for (const s of summary) table.push([s.model, s.floor === null ? '-' : `${(s.floor * 100).toFixed(0)}%`, Number.isNaN(s.noise) ? '-' : s.noise.toFixed(1),
      ...cfg.formats.map(f => (s.slopes[f] ?? NaN).toFixed(2)), ...cfg.formats.map(f => s.mean[f].toFixed(1))])
    const w = table[0].map((_, i) => Math.max(...table.map(r => String(r[i]).length)))
    for (const r of table) console.log(r.map((c, i) => String(c).padEnd(w[i])).join(' | '))
    console.log('\nspread (max-min mean, pp):')
    for (const s of summary) {
      const ms = cfg.formats.map(f => s.mean[f])
      console.log(`  ${s.model}: ${(Math.max(...ms) - Math.min(...ms)).toFixed(1)}`)
    }
  }
  console.log('\nconfound note: answer format (`Q<n>: value`) is held constant across arms; see README for the free-answer arm.')
}

main().catch(e => { console.error(e); process.exit(1) })
