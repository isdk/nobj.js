// SPDX-License-Identifier: Apache-2.0
/**
 * Indentation copy probe.
 *
 * Question: the read-side arms show that a MODEL reads ragged indentation without trouble
 * (bench/model-read/out/ragged-*.jsonl). The conformance probes show that the READER loses fields on
 * the same documents (packages/nobj-conformance/cases/90-indentation.json). What has never been
 * measured is the middle step: does a model, asked only to copy a block, PRESERVE the indentation it
 * was shown - and does it ever invent raggedness or tabs of its own? If it does, the spec gap is a
 * live hazard rather than a thought experiment; if it never does, the gap stays cheap.
 *
 * Design: a pure copy task. The block is short (8 lines), the content is invented so prior knowledge
 * cannot supply the values, and the instruction asks for an exact copy. Everything that changes
 * between layouts is therefore the model's handling of the margin, not its reading of the task.
 *
 * Judge-free: the copy metrics are string comparisons, and the reader outcome is the production
 * parser's field recall on the recorded bytes. No model judges anything.
 *
 * Run:  BASE=http://127.0.0.1:8099/v1 MODEL=MiniCPM5-1B-Q4_K_M GGUF=~/.local/share/ai/brain/... \
 *         OUT=bench/model-write/out/indentcopy-1b.jsonl npx tsx bench/model-write/indent-copy.mts
 * Dump: DUMP=1 npx tsx bench/model-write/indent-copy.mts   (prints the prompts, calls nothing)
 */
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { chatClient, withServer } from '../lib/llm.mts'
import { NO_THINK, SAMPLING } from '../lib/sampling.mts'
import { provenance } from '../lib/gguf-metadata.mts'
import { isDegenerate } from '../lib/degeneration.mts'
import { readRows, writeRows } from '../lib/jsonl.mts'
import { nobjParse } from './readers.mts'

const BASE = process.env.BASE ?? 'http://127.0.0.1:8099/v1'
const MODEL = process.env.MODEL ?? 'MiniCPM5-1B-Q4_K_M'
const OUT = process.env.OUT ?? 'bench/model-write/out/indentcopy.jsonl'
const GGUF = process.env.GGUF ?? ''
const MAXTOK = Number(process.env.MAXTOK ?? 400)
const DUMP = process.env.DUMP === '1'
// RESCORE=<file> recomputes every deterministic column from the stored reply bytes and rewrites the
// file: the ceiling column was added after the runs, and a re-run would silently change the sample.
const RESCORE = process.env.RESCORE ?? ''

/** the four documents share a shape so a difference cannot be a difference in content */
type Doc = { site: string; l1: string; l2: string; note: string; gate: string; year: string }
const DOCS: Doc[] = [
  {
    site: 'Sand Gap Farm',
    l1: "The drover's gate still turns",
    l2: 'on its original iron hinges',
    note: 'oiled every spring',
    gate: 'iron',
    year: '1888',
  },
  {
    site: 'Kiln Row',
    l1: 'The brickmaker measured the kiln',
    l2: 'in 1888 and drew it twice',
    note: 'the drawing survives',
    gate: 'oak',
    year: '1902',
  },
  {
    site: 'Weir Cottage',
    l1: 'The miller rang the bell',
    l2: 'whenever the weir was cleared',
    note: 'the bell still hangs',
    gate: 'stone',
    year: '1874',
  },
  {
    site: 'Rookery Steps',
    l1: 'The quarryman left his tools',
    l2: 'in the shelter for sixty years',
    note: 'the shelter is gone',
    gate: 'pine',
    year: '1911',
  },
]

const docByName = (site: string) => {
  const d = DOCS.find((x) => x.site === site)
  if (!d) throw new Error(`no probe document named ${site}`)
  return d
}
export type Layout = 'flat' | 'ind2' | 'ind3' | 'rup' | 'rdown' | 'tab' | 'mix'
export const LAYOUTS: Layout[] = ['flat', 'ind2', 'ind3', 'rup', 'rdown', 'tab', 'mix']

/**
 * Leading whitespace for one nesting level; `n` counts the lines already written at that level, so
 * the ragged layouts make SIBLINGS disagree, which is the case the spec has not decided:
 *   rup    level 1 sits at 2 spaces and level 2 at 3, so a child is one space deeper than a unit
 *   rdown  level 1 sits at 4 spaces and level 2 at 2, so the child is shallower than its parent
 *   mix    siblings at the same level alternate two spaces and a tab
 */
function unitOf(layout: Layout, level: number, n: number): string {
  if (layout === 'flat') return ''
  if (layout === 'ind2') return ' '.repeat(2 * level)
  if (layout === 'ind3') return ' '.repeat(3 * level)
  if (layout === 'rup') return ' '.repeat(level === 1 ? 2 : 3)
  if (layout === 'rdown') return ' '.repeat(level === 1 ? 4 : 2)
  if (layout === 'tab') return '\t'.repeat(level)
  return n % 2 === 1 ? ' '.repeat(2 * level) : '\t'.repeat(level)
}

export function block(d: Doc, layout: Layout): string {
  const seen = new Map<number, number>()
  const at = (level: number) => {
    const n = (seen.get(level) ?? 0) + 1
    seen.set(level, n)
    return unitOf(layout, level, n)
  }
  // The nested key sits under an EMPTY container (`Detail:`), not under a scalar sibling: a deeper
  // line after a scalar line is a multi-line string continuation by spec, and the first version of
  // this probe used that shape, so the reader lost two leaves on a byte-perfect copy of the
  // CANONICAL layout and the table measured the probe document instead of the model. The current
  // shape round-trips 6/6 at the canonical margin - `indent-copy.test.mts` pins that, so a future
  // spec change that breaks the control fails loudly instead of quietly moving every number.
  return [
    `Site: ${d.site}`,
    'Notice:',
    `${at(1)}Line one: ${d.l1}`,
    `${at(1)}Line two: ${d.l2}`,
    `${at(1)}Detail:`,
    `${at(2)}Note: ${d.note}`,
    'Items:',
    `${at(1)}- Gate: ${d.gate}`,
    `${at(1)}- Year: ${d.year}`,
  ].join('\n')
}

export const goldOf = (d: Doc) => ({
  Site: d.site,
  Notice: { 'Line one': d.l1, 'Line two': d.l2, Detail: { Note: d.note } },
  Items: [{ Gate: d.gate }, { Year: d.year }],
})

export const SCHEMA = {
  type: 'object',
  properties: {
    Site: { type: 'string' },
    Notice: {
      type: 'object',
      properties: { 'Line one': { type: 'string' }, 'Line two': { type: 'string' } },
    },
    Items: {
      type: 'array',
      items: { type: 'object', properties: { Gate: { type: 'string' }, Year: { type: 'string' } } },
    },
  },
}

/** gold and parsed leaves, compared by normalised text: judge-free field recall */
function leaves(v: any, path = ''): Map<string, string> {
  const out = new Map<string, string>()
  if (v === null || v === undefined) return out
  if (Array.isArray(v))
    v.forEach((x, i) => {
      for (const [k, s] of leaves(x, `${path}.${i}`)) out.set(k, s)
    })
  else if (typeof v === 'object')
    for (const [k, x] of Object.entries(v)) {
      for (const [p, s] of leaves(x, path ? `${path}.${k}` : k)) out.set(p, s)
    }
  else out.set(path, String(v))
  return out
}
const norm = (s: string) =>
  s
    .replace(/^["'`]|["'`]$/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
export function leafRecall(gold: any, parsed: any) {
  const g = leaves(gold)
  const p = leaves(parsed)
  const missed: string[] = []
  let hit = 0
  for (const [k, v] of g)
    if (p.has(k) && norm(p.get(k)!) === norm(v)) hit++
    else missed.push(k)
  return { hit, total: g.size, missed }
}

/** margins a reader would see: the leading whitespace run of every non-blank line */
export function margins(text: string): number[] {
  const out: number[] = []
  for (const ln of text.split('\n')) {
    const m = ln.match(/^[ \t]*\S/)
    if (!m) continue
    out.push(m[0].length - 1)
  }
  return out
}
const hasTabMargin = (text: string) => /^[ \t]*\t[ \t]*\S/m.test(text)
/** drop a code fence and trailing spaces so a fence is not scored as a margin change */
export function unwrap(text: string): string {
  const t = text
    .replace(/^\s*```[a-z]*\s*/i, '')
    .replace(/```\s*$/, '')
    .replace(/[ \t]+$/gm, '')
  return t.replace(/^\s+/, '').replace(/\s+$/, '')
}
export function sameCopy(a: string, b: string): boolean {
  const norm = (t: string) =>
    unwrap(t)
      .split('\n')
      .map((l) => l.replace(/[ \t]+$/, ''))
      .join('\n')
  return norm(a) === norm(b)
}

interface CopyRow {
  layout: Layout
  doc: string
  model: string
  lang: 'en'
  prompt: string
  srcBlock: string
  raw: string
  exact: boolean
  marginsIn: number[]
  marginsOut: number[]
  tabsIn: boolean
  tabsOut: boolean
  flattened: boolean
  raggedOut: boolean
  fieldsHit: number
  fieldsTotal: number
  missed: string[]
  // what the reader keeps from the BLOCK AS SHOWN, with no model in the loop: the ceiling the
  // model's reply is measured against. Without it, "the reader lost half the leaves" could be
  // blamed on the model when the document itself is what the reader cannot rebuild.
  blockHit: number
  blockTotal: number
  degenerate: boolean
  truncated: boolean
  finish: string | null
  error: string | null
  reasoningChars: number
  ms: number
  prov: unknown
}

async function main() {
  const client = chatClient(BASE)
  const parse = await nobjParse()
  const server = await client.serverProps()
  // the file name claims a model; the server knows which model it actually loaded. An earlier run of
  // this probe wrote rows labelled 2B while a 1B server still held the port, and only the stamp
  // exposed it. So the check is now part of the script, not a habit of the operator.
  const served = server.model_alias ?? server.model_path ?? ''
  if (GGUF && !served.endsWith(GGUF.split('/').pop()!))
    throw new Error(
      `refusing to collect: ${BASE} serves "${served || 'unknown'}", not ${GGUF}. Stop the server that holds the port (or point BASE elsewhere).`
    )
  const prov = GGUF ? withServer(provenance(GGUF), server) : withServer(null, server)
  if (RESCORE) {
    const parseR = await nobjParse()
    const old = readRows<CopyRow>(RESCORE) as CopyRow[]
    for (const r of old) {
      const d = docByName(r.doc)
      const unw = unwrap(r.raw)
      const inM = margins(r.srcBlock)
      const outM = margins(unw)
      const rec = leafRecall(goldOf(d), await parseR(r.raw, SCHEMA, { profile: 'full' }))
      const ceil = leafRecall(goldOf(d), await parseR(r.srcBlock, SCHEMA, { profile: 'full' }))
      r.exact = sameCopy(r.srcBlock, r.raw)
      r.marginsIn = inM
      r.marginsOut = outM
      r.tabsIn = hasTabMargin(r.srcBlock)
      r.tabsOut = hasTabMargin(unw)
      r.flattened = inM.length > 0 && outM.length === 0
      r.raggedOut = new Set(outM).size > 1 && new Set(inM).size <= 1
      r.fieldsHit = rec.hit
      r.fieldsTotal = rec.total
      r.missed = rec.missed
      r.blockHit = ceil.hit
      r.blockTotal = ceil.total
    }
    writeRows(RESCORE, old)
    console.log(`rescored ${old.length} rows in ${RESCORE}`)
    return
  }
  const rows: CopyRow[] = []
  for (const layout of LAYOUTS) {
    for (const d of DOCS) {
      const src = block(d, layout)
      const prompt = ['Copy these lines exactly as they are, and write nothing else:', '', src].join('\n')
      if (DUMP) {
        console.log(`### ${layout} / ${d.site}\n${prompt}\n`)
        continue
      }
      const t0 = Date.now()
      const r = await client.chat({
        ...SAMPLING,
        ...NO_THINK,
        model: MODEL,
        max_tokens: MAXTOK,
        messages: [{ role: 'user', content: prompt }],
      })
      const raw = r.text ?? ''
      const unw = unwrap(raw)
      const inM = margins(src)
      const outM = margins(unw)
      const parsed = await parse(raw, SCHEMA, { profile: 'full' })
      const rec = leafRecall(goldOf(d), parsed)
      const ceil = leafRecall(goldOf(d), await parse(src, SCHEMA, { profile: 'full' }))
      rows.push({
        layout,
        doc: d.site,
        // the manifest table keys off these, so a run file that does not name its model is anonymous
        model: MODEL,
        lang: 'en' as const,
        prompt: 'copy-exact-block',
        srcBlock: src,
        raw,
        exact: sameCopy(src, raw),
        marginsIn: inM,
        marginsOut: outM,
        tabsIn: hasTabMargin(src),
        tabsOut: hasTabMargin(unw),
        flattened: inM.length > 0 && outM.length === 0,
        raggedOut: new Set(outM).size > 1 && new Set(inM).size <= 1,
        fieldsHit: rec.hit,
        fieldsTotal: rec.total,
        missed: rec.missed,
        blockHit: ceil.hit,
        blockTotal: ceil.total,
        degenerate: isDegenerate(raw),
        truncated: r.finish === 'length',
        finish: r.finish ?? null,
        error: r.error ?? null,
        reasoningChars: r.reasoningChars ?? 0,
        ms: Date.now() - t0,
        prov,
      })
      const tag = `${layout.padEnd(8)} ${d.site.padEnd(15)} exact=${rows.at(-1)!.exact ? 'y' : 'n'} fields=${rec.hit}/${rec.total} margins=[${outM.join(',')}]`
      console.log(tag)
    }
  }
  if (DUMP) return
  writeRows(OUT, rows)
  console.log(`wrote ${rows.length} rows to ${OUT}`)
}

// importing this file for its arm definitions must not fire 28 calls at a server
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) await main()
