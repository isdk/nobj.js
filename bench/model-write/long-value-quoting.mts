// SPDX-License-Identifier: Apache-2.0
/**
 * Quote-form experiment (rewritten; ISSUES I-16).
 *
 * Question: when we tell a small model HOW to write a long value, can the parser get that value
 * back exactly - when the value itself contains quotation marks? This is the risk surface of the
 * renderer's quoting policy, so the answer should come from measurement, not from design intuition.
 *
 * What the first version got wrong (why it was rewritten):
 *   - the payload carried the experiment's own condition label (`Site = sq-0`), so the model spent
 *     its effort copying meaningless tokens and often echoed the data block's `NAME = VALUE` shape;
 *   - the instruction contained `NAME: VALUE`, which the model literally turned into a field named
 *     `NAME`;
 *   - scores then measured prompt copying and uppercase drift, not quote handling.
 * This version: meaningful content a model can read as a real notice, self-explanatory field names,
 * the condition recorded only in the log row, gold delimited with guillemets so inner quotes are
 * unambiguous, and separate metrics so quote handling is not confused with casing or prompt echo.
 *
 * Factors
 *   quoteClass  the gold notice contains a single quote only | a double quote only | both
 *   form        how the long value is asked for: double quotes with backslash escapes |
 *               flip the quote style so no escaping is needed | indented block below the name |
 *               one line with no quotes
 *
 * Judge-free: scores are computed on the PARSED value (production `full` profile) against gold.
 * n = 12 items per class, one call per (class, form, item) => 3 classes x 4 forms x 12 = 144 calls.
 *
 * Run:   BASE=http://127.0.0.1:8082/v1 MODEL=MiniCPM5-1B-Q4_K_M OUT=out/quote-1b-v2.jsonl \
 *          npx tsx bench/model-write/long-value-quoting.mts
 * Dump:  DUMP=1 npx tsx bench/model-write/long-value-quoting.mts   (prints the prompts, calls nothing)
 */
import { wilsonStr } from '../lib/stats.mts'
import { readRows, writeRows } from '../lib/jsonl.mts'
import { chatClient } from '../lib/llm.mts'
import { NO_THINK, SAMPLING } from '../lib/sampling.mts'
import { nobjParse } from './readers.mts'

const BASE = process.env.BASE ?? 'http://127.0.0.1:8082/v1'
const MODEL = process.env.MODEL ?? 'MiniCPM5-1B-Q4_K_M'
const OUT = process.env.OUT ?? 'out/quote-1b-v2.jsonl'
const MAXTOK = Number(process.env.MAXTOK ?? 300)
const DUMP = process.env.DUMP === '1'
// RESCORE=<file> reprints the table from stored rows: the metrics are pure functions of the row,
// so a scorer change is a re-score, not a re-run (and a re-run would silently change the sample).
const RESCORE = process.env.RESCORE ?? ''

// Gold uses plain ASCII quotes on purpose: a curly-vs-straight difference is a tokenizer artifact,
// not the quoting policy under test.
// Meaningful, self-contained sentences. Nothing here is knowable from prior knowledge (invented
// sites), so the only way to get the gold value is to transcribe what the prompt says.
type QuoteClass = 'single' | 'double' | 'both'
const ITEMS: Record<QuoteClass, Array<[string, string]>> = {
  single: [
    ["Thornfield Ferry", `The volunteers rebuilt the blacksmith's forge behind the mill.`],
    ["Low Road Halt", `The station master's dog guarded the luggage room until 1961.`],
    ["Weir Cottage", `The miller's daughter rang the bell whenever the weir was cleared.`],
    ["Harrow Gate", `The gardener's name is cut into the west side of the gate.`],
    ["Saltmarsh Chapel", `The priest's notes describe a ferry that ran twice on Sundays.`],
    ["Kiln Row", `The brickmaker's son measured the kiln in 1888 and drew it twice.`],
    ["Ferry Lane Well", `The well was dug for the ferryman's horses, not for the village.`],
    ["Broadacres Cross", `The parish clerk's ledger lists twelve paths crossing here.`],
    ["Old Tannery Yard", `The tanner's vats were covered over when the stream was moved.`],
    ["Rookery Steps", `The quarryman's tools were left in the shelter for sixty years.`],
    ["Market Cross", `The bellringer's hours changed with the harvest each autumn.`],
    ["Sand Gap Farm", `The drover's gate still turns on its original iron hinges.`],
  ],
  double: [
    ["Thornfield Ferry", `The board calls this route "the long walk", and the sign is new.`],
    ["Low Road Halt", `A volunteer painted the shelter "quiet please", in white letters.`],
    ["Weir Cottage", `The notice board marks the path "closed in winter" since 1974.`],
    ["Harrow Gate", `One panel describes the field as "the common", though it is fenced.`],
    ["Saltmarsh Chapel", `The leaflet names this walk "the salt route", in small print.`],
    ["Kiln Row", `The survey sheet labels the mound "unknown", with a question mark.`],
    ["Ferry Lane Well", `The map shows the well as "dry", although water appears in spring.`],
    ["Broadacres Cross", `The trust calls the cross "the meeting place", and so do locals.`],
    ["Old Tannery Yard", `The report describes the yard "out of use" from 1902 onwards.`],
    ["Rookery Steps", `A sign at the top reads "no climbing", added after the 1998 report.`],
    ["Market Cross", `The charter names this market "the small one", held on Thursdays.`],
    ["Sand Gap Farm", `The plan marks the barn "to be removed", but it still stands.`],
  ],
  both: [
    ["Thornfield Ferry", `The plaque reads "the widow's walk", and the date below is wrong.`],
    ["Low Road Halt", `A ticket in the case is stamped "return, one passenger", dated 1911.`],
    ["Weir Cottage", `The deed names "the miller's meadow" twice, both times by the stream.`],
    ["Harrow Gate", `The guide calls it "the gardener's gate", and the gate is iron.`],
    ["Saltmarsh Chapel", `The register records "the priest's ferry" as a Sunday crossing.`],
    ["Kiln Row", `The invoice lists "the brickmaker's clay" delivered in March 1877.`],
    ["Ferry Lane Well", `The surveyor noted "the ferryman's well" beside the horse track.`],
    ["Broadacres Cross", `The map labels "the clerk's path", which no longer exists.`],
    ["Old Tannery Yard", `The ledger marks "the tanner's pit" as filled in 1903.`],
    ["Rookery Steps", `The report calls these "the quarryman's steps", cut in 1859.`],
    ["Market Cross", `The bell reads "the bellringer's hour", struck at four each day.`],
    ["Sand Gap Farm", `The notice names "the drover's gate" and asks visitors to close it.`],
  ],
}

type Form = 'dq' | 'flip' | 'indent' | 'indent4' | 'indentT' | 'oneline' | 'jsonish' | 'verbatim'
const ALL_FORMS: Form[] = ['dq', 'flip', 'indent', 'indent4', 'indentT', 'oneline', 'jsonish', 'verbatim']
// Prompt versions are recorded per row, and the wording is pinned here, so any published number can
// be traced to the exact text that produced it. Each version exists because the previous one measured
// something wrong (see the ledger on FORM_INSTRUCTION below).
const PROMPTS = ['v3', 'v5', 'v6', 'v7', 'v7r', 'v8'] as const
type PromptVersion = (typeof PROMPTS)[number]
const PROMPT_VERSION = (process.env.PROMPT ?? 'v7') as PromptVersion
if (!PROMPTS.includes(PROMPT_VERSION)) throw new Error(`unknown PROMPT=${PROMPT_VERSION}`)

/** The exact line(s) each form is supposed to produce - used by v8 (verbatim ceiling control) and by
 *  the indent arms, where the indentation unit is part of the convention under test. */
function targetFor(notice: string, form: Form, indentUnit = '  '): string {
  const esc = notice.replace(/"/g, '\\"')
  switch (form) {
    case 'dq': case 'verbatim': return `Notice text: "${esc}"`
    case 'flip': return notice.includes("'") ? `Notice text: "${notice}"` : `Notice text: '${notice}'`
    case 'jsonish': return `"Notice text": "${esc}"`
    case 'indent': return `Notice text:\n${indentUnit}${notice}`
    case 'indent4': return `Notice text:\n    ${notice}`
    case 'indentT': return `Notice text:\n\t${notice}`
    case 'oneline': return `Notice text: ${notice}`
  }
}

/**
 * Prompt ledger. Each version exists because the previous one measured something wrong; the wording
 * is pinned here so any published number names the exact text that produced it.
 *
 * v3 - one idea per line, one field, no decorations, NO stated output shape.
 *      1B: flip 38.9 fid (the only 1B signal found). 2B: `missing` 97.2 (dq) / 100.0 (flip) - with no
 *      shape stated, models write the bare value with no field name.
 * v5 - v3 plus one shape line `Notice text: <the notice>`.
 *      2B: indent 97.2, oneline 97.2, but dq 27.8 / flip 8.3 with `missing` 72-89: the model wrapped
 *      the WHOLE line in quotes (`"Notice text: \"...\""`), which the reader cannot parse (I-23).
 *      1B: 100% template echo - it copies `<the notice>` literally.
 * v6 - the shape line itself shows the quotes AROUND THE VALUE ONLY, so "wrap it in quotes" cannot
 *      read as "quote the whole line"; the form rule is one short sentence about the inside.
 */
const v7SHAPES: Record<Form, string> = { dq: 'Notice text: "<the notice>"', flip: 'Notice text: \'<the notice>\'', indent: 'Notice text:', indent4: 'Notice text:', indentT: 'Notice text:', oneline: 'Notice text: <the notice>', jsonish: '"Notice text": "<the notice>"', verbatim: '<the line>' }

const FORM_INSTRUCTION: Record<PromptVersion, Partial<Record<Form, string>>> = {
  v3: {
    dq: 'Put the notice inside double quotes, and write a backslash before every double quote that is part of the notice.',
    flip: 'Put the notice inside quotes. Use the quote character that does not appear inside the notice. Do not use a backslash.',
    indent: 'Write the line Notice text: with nothing after it, then write the notice on the next line, indented two spaces. Use no quotes.',
    oneline: 'Write the notice directly after Notice text: and use no quotes.',
  },
  v5: {
    dq: 'Put the notice inside double quotes. Write a backslash before every double quote that is inside the notice.',
    flip: 'Put the notice inside quotes. If the notice has a double quote inside it, use single quotes around the notice. Never write a backslash.',
    indent: 'Write nothing after the colon. Write the notice on the next line, indented two spaces, with no quotes.',
    oneline: 'Write the notice after the colon, on the same line, with no quotes.',
  },
  v7r: {
    dq: 'Write the notice between the quotes. Put a backslash before every double quote that belongs to the notice.',
    flip: 'Write the notice between the quotes. If the notice contains a single quote, use double quotes instead. Write no backslash.',
    indent: 'Write nothing after the colon, then write the notice on the next line, indented two spaces, with no quotes.',
    indent4: 'Write nothing after the colon, then write the notice on the next line, indented four spaces, with no quotes.',
    indentT: 'Write nothing after the colon, then write the notice on the next line, indented with one tab, with no quotes.',
    oneline: 'Write the notice where the placeholder is. Add no quotes of your own.',
    jsonish: 'Write the notice between the quotes. Put a backslash before every double quote that belongs to the notice.',
    verbatim: 'Copy the line exactly as it is.',
  },
  v8: {
    dq: 'Copy the line exactly as it is.',
    flip: 'Copy the line exactly as it is.',
    indent: 'Copy the two lines exactly as they are.',
    indent4: 'Copy the two lines exactly as they are.',
    indentT: 'Copy the two lines exactly as they are.',
    oneline: 'Copy the line exactly as it is.',
    jsonish: 'Copy the line exactly as it is.',
    verbatim: 'Copy the line exactly as it is.',
  },
  v7: {
    dq: 'Write the notice between the quotes. Put a backslash before every double quote that belongs to the notice.',
    flip: 'Write the notice between the quotes. If the notice contains a single quote, use double quotes instead. Write no backslash.',
    indent: 'Write nothing after the colon, then write the notice on the next line, indented two spaces, with no quotes.',
    oneline: 'Write the notice where the placeholder is. Add no quotes of your own.',
    jsonish: 'Write the notice between the quotes. Put a backslash before every double quote that belongs to the notice.',
  },
  v6: {
    dq: 'Write the notice between those double quotes. Before any double quote that belongs to the notice, write a backslash.',
    flip: 'Write the notice between those quotes. If the notice itself contains a single quote, use double quotes instead. Write no backslash.',
    indent: 'Write nothing after the colon, then write the notice on the next line, indented two spaces, with no quotes.',
    oneline: 'Write the notice where the placeholder is, with no quotes of your own.',
  },
}

const SHAPE_LINE: Record<PromptVersion, Partial<Record<Form, string>>> = {
  v3: { dq: '', flip: '', indent: '', oneline: '' },
  v5: { dq: 'Notice text: <the notice>', flip: 'Notice text: <the notice>', indent: 'Notice text:', oneline: 'Notice text: <the notice>' },
  v6: { dq: 'Notice text: "<the notice>"', flip: 'Notice text: \'<the notice>\'', indent: 'Notice text:', oneline: 'Notice text: <the notice>' },
  v7: v7SHAPES,
  v7r: v7SHAPES,
  v8: { dq: '', flip: '', indent: '', indent4: '', indentT: '', oneline: '', jsonish: '', verbatim: '' },
}

// A prompt version defines only some forms (v3 predates the indent-unit and jsonish arms). Asking a
// version for a form it never defined is a configuration error, not an empty instruction.
function instr(version: PromptVersion, form: Form): string {
  const s = FORM_INSTRUCTION[version][form]
  if (s === undefined) throw new Error(`prompt ${version} defines no instruction for form ${form}`)
  return s
}
function shape(version: PromptVersion, form: Form): string {
  const s = SHAPE_LINE[version][form]
  if (s === undefined) throw new Error(`prompt ${version} defines no shape line for form ${form}`)
  return s
}

// FORMS=dq,oneline lets a tier run only the arms that produce signal there (1B: the escaping arms
// collapse and waste calls); the condition is still recorded per row.
// Default: the forms THIS prompt version defines. A version predates some forms (v3 has no indent
// arms, v7 has no tab/4-space/verbatim arms), and running such a form used to print an instruction
// line that was empty string - the model then got no quoting rule and the row still counted.
const FORMS: Form[] = (process.env.FORMS ? process.env.FORMS.split(',').map(x => x.trim()) : ALL_FORMS.filter(defined)) as Form[]
function defined(f: Form): boolean {
  return FORM_INSTRUCTION[PROMPT_VERSION][f] !== undefined && SHAPE_LINE[PROMPT_VERSION][f] !== undefined
}
for (const f of FORMS) {
  if (!ALL_FORMS.includes(f)) throw new Error(`unknown FORMS entry: ${f}`)
  if (!defined(f)) throw new Error(`FORMS=${f}: prompt ${PROMPT_VERSION} defines no instruction for it (defined: ${ALL_FORMS.filter(defined).join(',')})`)
}

function promptFor(_site: string, notice: string, form: Form): string {
  if (PROMPT_VERSION === 'v3')
    return ['Write one line that starts with: Notice text:', `Copy this notice word for word: ${notice}`, instr('v3', form), 'Write only that line.'].join('\n')
  if (PROMPT_VERSION === 'v7')
    return ['Copy this notice word for word:', notice, '', 'Write it in exactly this form, and write nothing else:', shape('v7', form), instr('v7', form)].join('\n')
  // v7r = the v7 wording with the two blocks swapped. It isolates ORDER, which v5 vs v7 mixed with
  // wording, and small models are known to weight the end of a prompt differently.
  if (PROMPT_VERSION === 'v7r')
    return ['Write it in exactly this form, and write nothing else:', shape('v7', form), instr('v7', form), '', 'Copy this notice word for word:', notice].join('\n')
  // v8 = verbatim ceiling: the exact target line(s) are shown, so the only thing left to measure is
  // how much fidelity the model + reader keep. Any fid shortfall here is NOT an instruction problem.
  if (PROMPT_VERSION === 'v8')
    return ['Copy these lines exactly as they are, and write nothing else:', targetFor(notice, form)].join('\n')
  return ['Write one line in this form:', shape(PROMPT_VERSION, form), '', 'Copy this notice word for word:', notice, '', instr(PROMPT_VERSION, form)].join('\n')
}

const client = chatClient(BASE)

const SCHEMA = {
  type: 'object',
  properties: { notice_text: { type: 'string', name: 'Notice text' } },
}

const collapse = (s: string) => s.replace(/\s+/g, ' ').trim()
const stripQuotes = (s: string) => s.replace(/["'\u201c\u201d\u2018'\\\u00ab\u00bb]/g, '').replace(/\s+/g, ' ').trim()
const words = (s: string) => collapse(s).toLowerCase().replace(/[^\p{L}\p{N}'\s]/gu, ' ').split(/\s+/).filter(Boolean)
function tokenF1(a: string, b: string) {
  const x = words(a)
  const y = words(b)
  const bag = new Map<string, number>()
  for (const w of x) bag.set(w, (bag.get(w) ?? 0) + 1)
  let inter = 0
  for (const w of y) { const n = bag.get(w) ?? 0; if (n > 0) { inter++; bag.set(w, n - 1) } }
  if (!x.length || !y.length) return 0
  const p = inter / y.length
  const q = inter / x.length
  return p + q === 0 ? 0 : (2 * p * q) / (p + q)
}

/** one stored call: the row is the measurement, everything printed is derived from it */
interface QuoteRow {
  quoteClass: QuoteClass
  form: Form
  item: number
  site: string
  gold: string
  promptVersion: PromptVersion
  copiedExample: boolean
  echoPrompt: boolean
  target?: string
  rawMirrorsTarget?: boolean
  fid: boolean
  fidCi: boolean
  quoteDebris: boolean
  tokenF1: number
  siteOk: boolean
  missing: boolean
  extraFields: number
  echoDelims: boolean
  backslashes: number
  truncated: boolean
  finish: string | null
  reasoning_chars: number
  thinking: string
  protocol: string
  raw: string
  parsed: Record<string, any> | null
}

const P = (x: unknown): string | undefined => (x === undefined || x === null ? undefined : String(x))

async function main() {
  if (DUMP) {
    console.log(`# PROMPT=${PROMPT_VERSION} forms=${FORMS.join(',')}`)
    const skipped = ALL_FORMS.filter(f => !defined(f))
    if (skipped.length) console.log(`# not defined by ${PROMPT_VERSION}: ${skipped.join(',')} (set PROMPT=v8 to run them)`)
    for (const f of FORMS) {
      const [site, notice] = ITEMS.both[0]
      console.log(`\n================ form=${f} ================\n`)
      console.log(promptFor(site, notice, f))
    }
    return
  }
  if (RESCORE) {
    report(readRows<QuoteRow>(RESCORE))
    return
  }
  const NObjParseNext = await nobjParse()
  const rows: QuoteRow[] = []
  for (const quoteClass of Object.keys(ITEMS) as QuoteClass[]) {
    for (const form of FORMS) {
      for (let i = 0; i < ITEMS[quoteClass].length; i++) {
        const [site, gold] = ITEMS[quoteClass][i]
        const r = await client.chat({
          model: MODEL,
          messages: [{ role: 'user', content: promptFor(site, gold, form) }],
          max_tokens: MAXTOK,
          ...NO_THINK,
          ...SAMPLING.protocol,
        })
        const raw = r.text
        const parsed = (await NObjParseNext(raw, SCHEMA, { profile: 'full' })) as Record<string, any> | null
        const got: string | undefined = P(parsed?.notice_text) ?? P(parsed?.Notice_text) ?? P(parsed?.Notice)
        const gotSite: string | undefined = P(parsed?.site_name) ?? P(parsed?.Site_name)
        const fid = got !== undefined && collapse(got) === collapse(gold)
        const fidCi = got !== undefined && collapse(got).toLowerCase() === collapse(gold).toLowerCase()
        const quoteDebris = got !== undefined && !fid && stripQuotes(got) === stripQuotes(gold)
        rows.push({
          quoteClass, form, item: i, site, gold, promptVersion: PROMPT_VERSION,
          copiedExample: /placeholder site|placeholder sentence|<the notice/i.test(raw),
          echoPrompt: /copy this notice|word for word|in exactly this form|write nothing else/i.test(got ?? ''),
          target: PROMPT_VERSION === 'v8' ? targetFor(gold, form) : undefined,
          rawMirrorsTarget: PROMPT_VERSION === 'v8' && collapse(raw) === collapse(targetFor(gold, form)),
          fid, fidCi, quoteDebris,
          tokenF1: got !== undefined ? tokenF1(got, gold) : 0,
          siteOk: gotSite !== undefined && collapse(gotSite).toLowerCase() === site.toLowerCase(),
          missing: got === undefined,
          extraFields: parsed ? Object.keys(parsed).filter(k => !/site|notice/i.test(k)).length : 0,
          echoDelims: got !== undefined && /[\u00ab\u00bb]/.test(got),
          backslashes: (raw.match(/\\/g) ?? []).length,
          truncated: r.finish === 'length', finish: r.finish ?? null, reasoning_chars: r.reasoningChars ?? 0,
          thinking: 'off', protocol: 'temperature=0,top_p=1,seed=42',
          raw, parsed,
        })
        process.stdout.write(`.${rows.length}`)
      }
    }
  }
  writeRows(OUT, rows)
  console.log(`\n\nwrote ${rows.length} rows -> ${OUT}\n`)

  report(rows)
}

function report(rows: QuoteRow[]) {
  const pct = (x: number, n: number) => (n ? (100 * x) / n : 0)
  const cell = (f: Form, c: QuoteClass) => rows.filter(r => r.form === f && r.quoteClass === c)
  const classes = Object.keys(ITEMS) as QuoteClass[]
  console.log('| form | ' + classes.map(c => `${c} fid% [CI]`).join(' | ') + ' | fid% all | fid_ci% | tokenF1 | missing% | echo\u00ab% | copied-example% | debris% | escapes/call | trunc% |')
  console.log('|---|' + classes.map(() => '---').join('') + '|---|---|---|---|---|---|---|---|---|')
  for (const f of FORMS) {
    const all = rows.filter(r => r.form === f)
    const cells = classes.map(c => { const g = cell(f, c); return `${pct(g.filter(r => r.fid).length, g.length).toFixed(1)} [${wilsonStr(g.filter(r => r.fid).length, g.length)}]` })
    const n = (k: keyof QuoteRow) => pct(all.filter(r => r[k]).length, all.length)
    console.log(`| ${f} | ${cells.join(' | ')} | ${n('fid').toFixed(1)} | ${n('fidCi').toFixed(1)} | ${(all.reduce((s, r) => s + r.tokenF1, 0) / all.length).toFixed(2)} | ${n('missing').toFixed(1)} | ${n('echoDelims').toFixed(1)} | ${n('copiedExample').toFixed(1)} | ${n('quoteDebris').toFixed(1)} | ${(all.reduce((s, r) => s + r.backslashes, 0) / all.length).toFixed(2)} | ${n('truncated').toFixed(1)} |`)
  }
  const tagLeak = rows.filter(r => /<\/record>/.test(String(r.parsed?.notice_text ?? '') + ''))
  console.log(`\nvalue swallowed the closing tag </record>: ${pct(tagLeak.length, rows.length).toFixed(1)}% of rows`)
  console.log('\npooled by quote class (all forms):')
  for (const c of Object.keys(ITEMS) as QuoteClass[]) {
    const g = rows.filter(r => r.quoteClass === c)
    console.log(`  ${c}: fid ${pct(g.filter(r => r.fid).length, g.length).toFixed(1)}  fid_ci ${pct(g.filter(r => r.fidCi).length, g.length).toFixed(1)}  debris ${pct(g.filter(r => r.quoteDebris).length, g.length).toFixed(1)}  missing ${pct(g.filter(r => r.missing).length, g.length).toFixed(1)}  site_ok ${pct(g.filter(r => r.siteOk).length, g.length).toFixed(1)}`)
  }
  console.log('\npooled by form (all classes): fid / case-insensitive fid')
  for (const f of FORMS) { const g = rows.filter(r => r.form === f); console.log(`  ${f}: ${pct(g.filter(r => r.fid).length, g.length).toFixed(1)} / ${pct(g.filter(r => r.fidCi).length, g.length).toFixed(1)}`) }
}

void main().catch(e => {
  console.error(e instanceof Error ? e.message : e)
  process.exit(1)
})
