// SPDX-License-Identifier: Apache-2.0
/**
 * What the tokenizer does at a value's edge — the mechanism side of the terminator/gap grid.
 *
 * The grid (out/stop-*.jsonl, Table `stop`) measures what a mark costs the model in accuracy and in
 * tokens. This script answers the preceding question, which no accuracy column can answer: does the
 * mark even exist as its own token, or does it change the token that carries the value's last
 * character? That distinction is what separates "this arm costs tokens" from "this arm changes the
 * shape of the thing being read", and the grid already shows the two come apart: two trailing spaces
 * cost +0.2% tokens and 7.5 pp of accuracy at 1B, while an extra space after the separator costs
 * +10.1% tokens and 2.2 pp.
 *
 * It reads the SERVING tokenizer only (`POST /tokenize` for ids, `POST /detokenize` to name them), so
 * it never guesses a tokenizer from the file name. It calls no model, so it is free to re-run.
 *
 * Run: npx tsx bench/model-read/token-boundary-forms.mts \
 *        --base-url=http://127.0.0.1:8099/v1 --model=MiniCPM5-1B-Q4_K_M
 */
import { flag, knownFlags } from '../lib/cli.mts'
import { mdTable } from '../lib/table.mts'

knownFlags(['base-url', 'model', 'json'])
const base = flag('base-url', '')
if (!base) throw new Error('token-boundary-forms: --base-url is required')
const origin = new URL(base).origin
const model = flag('model', 'x')
const jsonOut = flag('json', '')

/** one line per probe; `value` is the token whose text must contain the last character of the value */
interface Probe {
  lang: string
  arm: string
  line: string
  value: string
}
const PROBES: Probe[] = [
  { lang: 'en', arm: 'nobj (baseline)', line: 'Capital: Berlin\n', value: 'Berlin' },
  { lang: 'en', arm: 'term_fullstop', line: 'Capital: Berlin.\n', value: 'Berlin' },
  { lang: 'en', arm: 'term_comma', line: 'Capital: Berlin,\n', value: 'Berlin' },
  { lang: 'en', arm: 'term_exclaim', line: 'Capital: Berlin!\n', value: 'Berlin' },
  { lang: 'en', arm: 'term_space', line: 'Capital: Berlin  \n', value: 'Berlin' },
  { lang: 'en', arm: 'sep_tight', line: 'Capital:Berlin\n', value: 'Berlin' },
  { lang: 'en', arm: 'sep_wide', line: 'Capital:  Berlin\n', value: 'Berlin' },
  { lang: 'en', arm: 'sep_fw (crossed)', line: 'Capital\uff1a Berlin\n', value: 'Berlin' },
  { lang: 'en', arm: 'term_fw (crossed)', line: 'Capital: Berlin\u3002\n', value: 'Berlin' },
  { lang: 'en', arm: 'x_fw (coherent)', line: 'Capital\uff1a Berlin\u3002\n', value: 'Berlin' },
  { lang: 'zh', arm: 'nobj (baseline)', line: '首都： 柏林\n', value: '柏林' },
  { lang: 'zh', arm: 'sep_tight', line: '首都：柏林\n', value: '柏林' },
  { lang: 'zh', arm: 'ascii', line: '首都: 柏林\n', value: '柏林' },
  { lang: 'zh', arm: 'ascii_tight', line: '首都:柏林\n', value: '柏林' },
  { lang: 'zh', arm: 'sep_wide', line: '首都：  柏林\n', value: '柏林' },
  { lang: 'zh', arm: 'term_fullstop', line: '首都： 柏林。\n', value: '柏林' },
  { lang: 'zh', arm: 'term_ascii', line: '首都： 柏林.\n', value: '柏林' },
  { lang: 'zh', arm: 'term_space', line: '首都： 柏林  \n', value: '柏林' },
  { lang: 'zh', arm: 'x_ascii (coherent)', line: '首都: 柏林.\n', value: '柏林' },
  { lang: 'zh', arm: 'x_ascii_tight', line: '首都:柏林.\n', value: '柏林' },
  // the line that NAMES the record: the wrapper arm changes exactly one character here, and at depth 1
  // it is the only character that changes anywhere in the block
  { lang: 'en', arm: 'wrapper (baseline)', line: 'dossier_1:\n', value: 'dossier_1' },
  { lang: 'en', arm: 'wrap_fw', line: 'dossier_1\uff1a\n', value: 'dossier_1' },
  { lang: 'en', arm: 'container (baseline)', line: 'record:\n', value: 'record' },
  { lang: 'en', arm: 'container fw', line: 'record\uff1a\n', value: 'record' },
  { lang: 'zh', arm: 'wrapper (baseline)', line: '\u6863\u6848_1:\n', value: '\u6863\u6848_1' },
  { lang: 'zh', arm: 'wrap_fw', line: '\u6863\u6848_1\uff1a\n', value: '\u6863\u6848_1' },
  { lang: 'zh', arm: 'container (baseline)', line: '\u8bb0\u5f55\uff1a\n', value: '\u8bb0\u5f55' },
  { lang: 'zh', arm: 'container ascii', line: '\u8bb0\u5f55:\n', value: '\u8bb0\u5f55' },
]

async function tokenize(text: string): Promise<number[]> {
  const res = await fetch(`${origin}/tokenize`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ model, content: text, add_special: false }),
  })
  if (!res.ok) throw new Error(`tokenize HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`)
  return (((await res.json()) as { tokens?: unknown[] }).tokens ?? []).map(Number)
}

async function detokenize(tokens: number[]): Promise<string> {
  const res = await fetch(`${origin}/detokenize`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ model, tokens }),
  })
  if (!res.ok) throw new Error(`detokenize HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`)
  return String(((await res.json()) as { content?: string }).content ?? '')
}

// id -> surface form, cached: the vocab lookup is the only per-token cost here
const PIECES = new Map<number, string>()
async function piece(id: number): Promise<string> {
  if (!PIECES.has(id)) PIECES.set(id, await detokenize([id]))
  return PIECES.get(id)!
}

const show = (s: string) => s.replace(/\n/g, '⏎').replace(/ /g, '·')

interface Row {
  lang: string
  arm: string
  line: string
  tokens: number
  pieces: string[]
  valueToken: string
  valueJoinedWithMark: boolean
}
const rows: Row[] = []
for (const p of PROBES) {
  const ids = await tokenize(p.line)
  const pieces = await Promise.all(ids.map(piece))
  // the token whose surface carries the value's final character: where the value "ends" for the model
  const endChar = p.value.at(-1)!
  const idx = pieces.reduce((best, s, k) => (s.includes(endChar) ? k : best), -1)
  rows.push({
    lang: p.lang,
    arm: p.arm,
    line: p.line,
    tokens: ids.length,
    pieces,
    valueToken: idx < 0 ? '(not found)' : pieces[idx]!,
    valueJoinedWithMark: idx >= 0 && pieces[idx]!.includes(endChar) && pieces[idx]! !== p.value,
  })
}

const table = mdTable(
  ['lang', 'arm', 'line (·=space ⏎=newline)', 'tokens', 'token sequence', 'token carrying the value edge', 'mark fused into that token?'],
  rows.map(r => [
    r.lang,
    r.arm,
    `\`${show(r.line)}\``,
    String(r.tokens),
    r.pieces.map(s => `\`${show(s)}\``).join(' '),
    `\`${show(r.valueToken)}\``,
    r.valueJoinedWithMark ? 'yes' : 'no',
  ]),
)
console.log(`serving tokenizer: ${model}\n`)
console.log(table)
console.log(
  `
read: two token counts can be equal while the token SHAPE is not. That is why the accuracy grid and
this table are both needed: the grid prices the difference, this table says what physically changed.`,
)
if (jsonOut) {
  const { writeFileSync } = await import('node:fs')
  writeFileSync(jsonOut, JSON.stringify({ model, rows }, null, 1))
}
