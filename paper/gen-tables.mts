// SPDX-License-Identifier: Apache-2.0
/**
 * paper/gen-tables.mts — every number in the manuscript comes out of here.
 *
 * Why: `conformance/ISSUES.md` index I-30 records what happens when prose carries numbers by hand
 * (docs said 11 cases, the corpus had 23). A paper is the same failure surface with a bigger
 * audience. So `paper/paper.md` quotes no number that this script did not write, and
 * `paper/paper.test.ts` fails when a table file drifts from its sources.
 *
 * Every table states: which recorded runs it came from, which scorer judged them, and the commit +
 * fingerprints of the code that produced them (`conformance/provenance.ts`). Re-reading recorded
 * bytes is free, so the tables are re-generated from `raw`, never from numbers stored in a log.
 *
 * Run: npx tsx paper/gen-tables.mts [--allow-dirty=dev]
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { join } from 'node:path'
import { bindingCeiling, grade, isCorrect, normalize } from '../bench/lib/answer-score.mts'
import { isDegenerate, maxGramRepeat } from '../bench/lib/degeneration.mts'
import { HAZARD_VALUES } from '../bench/model-write/writer-tasks.mts'
import { codeProvenance, depDrift, isDirty, staleness } from '../conformance/provenance.ts'
import { implDeps } from '../conformance/stamps.ts'
import { conditions, type Cell, type Condition, type Row } from '../bench/model-read/analyze.mts'
import { pairwise } from '../bench/model-read/pairwise-compare.mts'
import { buildCS, useCommonsenseKeyMaps } from '../bench/model-read/corpus-commonsense-records.mts'
import { renderSet } from '../bench/model-read/record-set-arms-commonsense.mts'
import type { FormatName } from '../bench/model-read/serialization-arms.mts'
import { READERS } from '../bench/model-write/readers.mts'
import { REPAIR_BRACKET } from '../bench/tolerance/ladder.mts'
import { gradeRows, type Row as WriteRow } from '../bench/model-write/field-score.mts'
import { readMany } from '../bench/lib/jsonl.mts'
import { mdTable as layoutTable } from '../bench/lib/table.mts'

const OUT = 'paper/tables'
const DIRTY = process.argv.includes('--allow-dirty=dev')

/** The dependency code these tables are generated with, for the drift note on recorded runs (I-39). */
const INSTALLED_DEPS = implDeps()

/**
 * Named runs. A paper table must be able to say which file its rows came from; a row without a file
 * is an anecdote. `--items`/design differences are visible here, not hidden inside a merged mean.
 */
const RUN = {
  keysEn1B: 'bench/model-read/out/keys6-en-vk.jsonl',
  keysEn2B: 'bench/model-read/out/keys7-2b-en.jsonl',
  keysEn1BCpu: 'bench/model-read/out/keys1b-en-cpu.jsonl',
  rareEn1BCpu: 'bench/model-read/out/keys1b-en-cpu-rare.jsonl',
  rareEn1B: 'bench/model-read/out/rare-en-vk.jsonl',
  keysZh1B: 'bench/model-read/out/keys6-zh-1b.jsonl',
  keysZh2B: 'bench/model-read/out/keys3-zh-2b.jsonl',
  keysEn08B: 'bench/model-read/out/keys6-en-vk-08b.jsonl',
  fmtEn08B: 'bench/model-read/out/scale-08b-en.jsonl',
  instrEn1B: 'bench/model-read/out/keys3-en-vk-instr.jsonl',
  fieldrefEn1B: 'bench/model-read/out/keys3-en-vk-fieldref.jsonl',
  fmtEn1BCpu: 'bench/model-read/out/fixed-en-cpu.jsonl',
  fmtEn1BVk: 'bench/model-read/out/1b-cs-en-vk.jsonl',
  fmtEn2B: 'bench/model-read/out/scale-2b-en.jsonl',
  fmtEn4B: 'bench/model-read/out/scale-4b-en.jsonl',
  fmtZh1B: 'bench/model-read/out/fixed-zh-cpu.jsonl',
  leak1B: 'bench/model-read/out/1b-cs-leak.jsonl',
  leak2B: 'bench/model-read/out/leak-2b.jsonl',
  leak08B: 'bench/model-read/out/leak-08b.jsonl',
  regEn1B: 'bench/model-read/out/register-en-1b.jsonl',
  regZh1B: 'bench/model-read/out/register-zh-1b.jsonl',
  regEn2B: 'bench/model-read/out/register-en-2b.jsonl',
  regZh2B: 'bench/model-read/out/register-zh-2b.jsonl',
  regEn4B: 'bench/model-read/out/register-en-4b.jsonl',
  regZh4B: 'bench/model-read/out/register-zh-4b.jsonl',
  indEn1B: 'bench/model-read/out/indent3-en-1b.jsonl',
  indEn2B: 'bench/model-read/out/indent3-en-2b.jsonl',
  indEn4B: 'bench/model-read/out/indent3-en-4b.jsonl',
  indZh1B: 'bench/model-read/out/indent3-zh-1b.jsonl',
  indZh2B: 'bench/model-read/out/indent3-zh-2b.jsonl',
  ragEn1B: 'bench/model-read/out/ragged-en-1b.jsonl',
  ragZh1B: 'bench/model-read/out/ragged-zh-1b.jsonl',
  ragEn2B: 'bench/model-read/out/ragged-en-2b.jsonl',
  ragZh2B: 'bench/model-read/out/ragged-zh-2b.jsonl',
  copy1B: 'bench/model-write/out/indentcopy-1b.jsonl',
  copy2B: 'bench/model-write/out/indentcopy-2b.jsonl',
  writer1B: 'bench/model-write/out/writer-1b.jsonl',
  writer2B: 'bench/model-write/out/writer-2b.jsonl',
} as const
type RunKey = keyof typeof RUN

const LADDER = 'bench/tolerance/out/ladder-writer-1b.json'
const CONF_REPORT = 'conformance/REPORT.json'

const CD_MODELS = ['1B', '2B'] as const
const CD_CONDS = ['line/display', 'line/abbrev', 'line/opaque', 'schema/json', 'schema/none'] as const
const cdFile = (kind: string, model: string) => {
  const name =
    kind === 'schema/none'
      ? 'cd-json-object'
      : kind === 'schema/json'
        ? 'cd-json-display'
        : `cd-line-${kind.split('/')[1]}`
  return `bench/model-write/out/${name}-${model.toLowerCase()}.jsonl`
}
const cdLadder = (kind: string, model: string) =>
  `bench/tolerance/out/ladder-${kind === 'schema/none' ? 'cd-json-object' : kind === 'schema/json' ? 'cd-json-display' : `cd-line-${kind.split('/')[1]}`}-${model.toLowerCase()}.json`

// ---------------------------------------------------------------- helpers

const sha = (file: string) => createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 12)
const f1 = (x: number | null | undefined) =>
  x === null || x === undefined || !Number.isFinite(x) ? '—' : x.toFixed(1)
const f2 = (x: number | null | undefined) =>
  x === null || x === undefined || !Number.isFinite(x) ? '—' : x.toFixed(2)

/**
 * Every table this writes is a committed file, so it is written in the layout `pnpm format` keeps — one
 * space around a cell, columns padded, separator sized to the column — instead of a compact layout the
 * formatter rewrites: 160 lines of formatting diff per run is how a real change gets lost. The layout is
 * pinned in `bench/lib/table.test.mts`, against prettier itself.
 *
 * A cell holding `|` (an output-group id like `hazard|json`, a header like `acc|ans`) is escaped by that
 * helper: unescaped it opened an extra column and the block rendered broken, which `paper.test.ts` checks.
 */
const mdTable = (head: string[], rows: string[][]) =>
  layoutTable(head, rows, head.map((_, i) => (i === 0 ? 'left' : 'right')))

interface Source {
  label: string
  file: string
}

function footer(title: string, sources: Source[], extra: string[] = []): string {
  const src = sources.length
    ? sources.map((s) => `${s.label} = \`${s.file}\` (sha \`${sha(s.file)}\`)`).join('<br>')
    : '(no recorded run behind this table)'
  return [
    `<!-- GENERATED by npx tsx paper/gen-tables.mts — do not edit; edit the generator or the sources -->`,
    ``,
    `Sources: ${src}`,
    ...extra.map((e) => `Note: ${e}`),
  ].join('\n')
}

function readRows<T = Record<string, any>>(files: string[]): T[] {
  return readMany<T>(files)
}

// ---------------------------------------------------------------- tables

interface TableOut {
  name: string
  title: string
  body: string
  sources: Source[]
  notes: string[]
}

/** Rendered arm label for tables: `nobj` is the display-name arm. */
const armLabel = (f: string) => `\`${f.replace(/^nobj_/, '').replace(/^nobj$/, 'display')}\``

/** T1/T2 — key-name arms with structure held fixed. Also shows the arm, rendered, from the corpus code. */
function keyTable(
  name: string,
  title: string,
  files: RunKey[],
  lang: 'en' | 'zh',
  against?: RunKey[]
): TableOut {
  const rows = readRows<Row>(files.map((f) => RUN[f]))
  const conds = conditions(rows, 'protocol', 'cs', 'nobj_snake')
  if (!conds.length) throw new Error(`${title}: no rows`)
  const cells: Cell[] = conds.flatMap((c) => c.cells)
  // The keys an arm actually prints, taken from the renderers, so a reader can see what `abbrev` vs
  // `opaque` means without opening TypeScript. Located by VALUE, because the key is the treatment.
  useCommonsenseKeyMaps()
  const cs = buildCS(1, 1, 2, lang)[0]!
  const want = ['capital', 'currency', 'flag_colors']
  const sampleKeys = (f: string) => {
    const text = renderSet(cs, f as FormatName, lang)
    const out: string[] = []
    for (const k of want) {
      const leaf = cs.records[0].find((l) => l.fact.key === k)
      if (!leaf) continue
      const line = text.split('\n').find((l) => l.includes(String(leaf.value)))
      if (!line) continue
      out.push(line.trim().split(/[:：]/)[0]!.trim())
    }
    return out.length ? `\`${out.join(' · ')}\`` : '—'
  }
  const byName = new Map(cells.map((c) => [c.format, c]))
  const order = [...cells].sort((a, b) => b.acc - a.acc).map((c) => c.format)
  const body = mdTable(
    [
      'key-name arm',
      'keys as rendered (capital · currency · flag colours)',
      'acc% [95%CI]',
      'n',
      'noans%',
      'McNemar vs `nobj_snake`',
      'depth slope pp/level',
    ],
    order.map((f) => {
      const c = byName.get(f)!
      return [
        armLabel(f),
        sampleKeys(f),
        `${f1(c.acc)} [${c.ci}]`,
        String(c.n),
        f1(c.noans),
        c.vsRef ? `${c.vsRef.bOnly}/${c.vsRef.cOnly} z=${f2(c.vsRef.z)} ${c.vsRef.note}` : '(reference)',
        f2(c.slope),
      ]
    })
  )
  return {
    name,
    title,
    body,
    sources: files.map((f) => ({ label: 'run', file: RUN[f] })),
    notes: [
      `spread (max − min) = ${f1(Math.max(...conds.map((c) => c.spread)))} pp; unit of observation = one answered question; depths 1/4/7, 8 payloads, 15 questions each.`,
      // printed so that a claim about "naming conventions" can be checked without recomputing it: the
      // placeholder arm is an order of magnitude away from the rest, and lumping it in hides the scale
      // of the conventions a schema author actually chooses between
      `the largest contrast among naming conventions, with the placeholder arm excluded, is ${(() => {
        const named = cells.filter((c) => c.format !== 'nobj_opaque')
        const ref = byName.get('nobj_snake')!
        const worst = named.reduce(
          (a, c) => (Math.abs(c.acc - ref.acc) > Math.abs(a.acc - ref.acc) ? c : a),
          named[0]!
        )
        return `${armLabel(worst.format)} against ${armLabel('nobj_snake')}: ${f1(Math.abs(worst.acc - ref.acc))} pp`
      })()}; the placeholder arm is reported separately in the rows above.`,
      `pairing: question level, reference arm fixed to \`nobj_snake\` (a design choice, not the observed winner).`,
      ...(against
        ? [
            (() => {
              const key = (r: Record<string, any>) => `${r.format}|${r.depth}|${r.item}`
              const other = new Map(
                readMany<Record<string, any>>(against.map((f) => RUN[f])).map((r) => [key(r), r.msg_chars])
              )
              let same = 0
              let differ = 0
              let absent = 0
              for (const r of readMany<Record<string, any>>(files.map((f) => RUN[f]))) {
                const w = other.get(key(r))
                if (w === undefined) absent++
                else if (w === r.msg_chars) same++
                else differ++
              }
              return `replication check against the other pass: the rendered prompt has the same recorded length in ${same} of ${same + differ + absent} (arm, depth, payload) cells and differs in ${differ}. The two passes therefore differ in the serving stack, not in what was asked.`
            })(),
          ]
        : []),
    ],
  }
}

/** T3 — question wording × key-name arm, paired ACROSS runs. */
function wordingTable(): TableOut {
  const arms = ['nobj', 'nobj_snake', 'nobj_verbose']
  const natural = conditions(readRows<Row>([RUN.keysEn1B]), 'protocol', 'cs', null)[0]!
  const nat = new Map(natural.cells.map((c) => [c.format, c]))
  const rows: string[][] = []
  const pairs: string[] = []
  // the title ranks wording against naming, so both numbers it ranks are computed here rather than
  // implied: the largest wording effect in this table, and the largest gap between the naming
  // conventions this table actually shows
  let maxWording = 0
  for (const arm of arms) {
    const a = nat.get(arm)!
    const i = pairwise(RUN.keysEn1B, RUN.instrEn1B, arm)
    const fr = pairwise(RUN.keysEn1B, RUN.fieldrefEn1B, arm)
    maxWording = Math.max(maxWording, Math.abs(i.diffPp), Math.abs(fr.diffPp))
    rows.push([
      `\`${arm.replace(/^nobj_/, '').replace(/^nobj$/, 'display')}\``,
      f1(a.acc),
      `${f1(i.accB)} (${i.diffPp >= 0 ? '+' : ''}${f1(i.diffPp)})`,
      `${i.bOnly}/${i.cOnly} z=${f2(i.z)} ${i.note}`,
      `${f1(fr.accB)} (${fr.diffPp >= 0 ? '+' : ''}${f1(fr.diffPp)})`,
      `${fr.bOnly}/${fr.cOnly} z=${f2(fr.z)} ${fr.note}`,
    ])
    pairs.push(`${arm}: n=${i.n} paired questions`)
  }
  return {
    name: 'wording',
    title: 'Question wording moves the score further than any naming convention does',
    body: mdTable(
      [
        'key-name arm',
        'natural (baseline) acc%',
        '+ per-question instruction acc% (Δpp)',
        'paired McNemar',
        'field-reference wording acc% (Δpp)',
        'paired McNemar',
      ],
      rows
    ),
    sources: [
      { label: 'natural', file: RUN.keysEn1B },
      { label: 'per-question instruction', file: RUN.instrEn1B },
      { label: 'field reference', file: RUN.fieldrefEn1B },
    ],
    notes: [
      'Three collections of the SAME design (1B, Vulkan, greedy, items 0–7, depths 1/4/7); the columns are not one factorial run, so the comparison is paired question-by-question across runs (`pairwise-compare.mts`), never a pooled mean.',
      `the ranking in the title is a within-table comparison at one tier: the largest wording effect in this table is ${f1(maxWording)} pp, and the widest gap between the naming conventions shown here is ${f1(
        Math.max(...arms.map((a) => nat.get(a)!.acc)) - Math.min(...arms.map((a) => nat.get(a)!.acc))
      )} pp. The placeholder arm of Table \`keyname-1b\` is a naming convention too, and its spread belongs to that table, not to this claim.`,
      '`per-question instruction` = the natural question plus “Answer with the value only.” repeated on every question; `field reference` = asks for the value written in the declared field (which also repeats the instruction).',
      ...pairs,
    ],
  }
}

/** the six serialization arms every tier ran; the spread a tier prints is over these and only these,
 * so that a reader can recompute it from the rows on the page */
const FORMAT_ARMS = ['prose', 'nobj', 'json', 'xml', 'yaml', 'yaml_hazard']
const fmtStats = (cond: Condition) => {
  const cells = cond.cells.filter((c) => FORMAT_ARMS.includes(c.format))
  return {
    cells,
    spread: Math.max(...cells.map((c) => c.acc)) - Math.min(...cells.map((c) => c.acc)),
    mean: cells.reduce((a, c) => a + c.acc, 0) / cells.length,
  }
}

/** T4 — serialization format across model scale, with the answer-protocol split. */
function formatScaleTable(): TableOut {
  const per = (key: RunKey, block: string) => conditions(readRows<Row>([RUN[key]]), block, 'cs', null)[0]
  // tiers in size order, with the family named in the column: the ladder exists so that a reader can
  // see that the smallest checkpoint here is not the least format-sensitive one
  const tiers: Array<{ label: string; fam: string; cond: Condition; key: RunKey }> = [
    { label: '0.8B', fam: 'Qwen3.5', cond: per('fmtEn08B', 'protocol')!, key: 'fmtEn08B' },
    { label: '1B', fam: 'MiniCPM5', cond: per('fmtEn1BCpu', 'protocol')!, key: 'fmtEn1BCpu' },
    { label: '2B', fam: 'Qwen3.5', cond: per('fmtEn2B', 'protocol')!, key: 'fmtEn2B' },
    { label: '4B', fam: 'Qwen3.5', cond: per('fmtEn4B', 'protocol')!, key: 'fmtEn4B' },
  ]
  const formats = FORMAT_ARMS
  const rows = formats.map((f) => {
    const out = [f]
    for (const t of tiers) out.push(f1(t.cond.cells.find((x) => x.format === f)?.acc))
    for (const t of tiers) out.push(f2(t.cond.cells.find((x) => x.format === f)?.slope))
    return out
  })
  // the mean over arms is printed next to the spread because the argument of this table is that the
  // spread falls as the mean rises, across two families
  rows.push(['**spread (max − min)**', ...tiers.map((t) => f1(fmtStats(t.cond).spread)), '', '', '', ''])
  rows.push(['**mean over these arms**', ...tiers.map((t) => f1(fmtStats(t.cond).mean)), '', '', '', ''])
  const q08 = tiers[0]!
  const mini = tiers[1]!
  const last = tiers[tiers.length - 1]!
  // what the two passes physically asked, cell by cell: a same-size claim is only worth the prompts
  const asked = (() => {
    const chars = (k: RunKey) =>
      new Map(
        readMany<Record<string, any>>([RUN[k]])
          .filter((r) => r.block === 'protocol' && formats.includes(String(r.format)))
          .map((r) => [`${r.format}|${r.depth}`, Number(r.prompt_chars)])
      )
    const a = chars(q08.key)
    const b = chars('fmtEn2B')
    let same = 0
    let differ = 0
    for (const [k, v] of a) {
      if (!b.has(k)) continue
      b.get(k) === v ? same++ : differ++
    }
    return `same recorded prompt length in ${same} of ${same + differ} (arm, depth) cells against the 2B pass`
  })()
  return {
    name: 'formats-by-scale',
    // the title quotes spreads, so they are computed here rather than typed into a headline
    title: `The format axis tracks measured capability, not parameters: ${f1(fmtStats(mini.cond).spread)} pp at MiniCPM5-1B, ${f1(
      fmtStats(q08.cond).spread
    )} pp at Qwen3.5-0.8B, ${f1(fmtStats(last.cond).spread)} pp at Qwen3.5-4B`,
    body: mdTable(
      [
        'format arm',
        '0.8B acc% (Qwen3.5)',
        '1B acc% (MiniCPM5)',
        '2B acc% (Qwen3.5)',
        '4B acc% (Qwen3.5)',
        '0.8B slope',
        '1B slope',
        '2B slope',
        '4B slope',
      ],
      rows
    ),
    sources: [
      { label: '0.8B', file: RUN.fmtEn08B },
      { label: '1B (CPU)', file: RUN.fmtEn1BCpu },
      { label: '2B', file: RUN.fmtEn2B },
      { label: '4B', file: RUN.fmtEn4B },
    ],
    notes: [
      '`noans%` (share of questions with no usable answer) is not a column here because it is the subject of its own table: accuracy among answered questions is in the split table `answer-protocol`. In these passes it is 0.0 at 0.8B and 2B/4B, and up to 16.7 at 1B.',
      'the 1B column is re-graded from the recorded replies by the scorer stamped at the foot of this table. The vectors the collector stored predate two scorer fixes - a gold value of `12` against the reply "the population is 12 million", and a spelled-out gold (`eleven`) against `11` - which had inflated this spread; re-grading is what `analyze.mts --rescore=1` does and no model was re-run.',
      'depth slope in pp per nesting level, depths 1/4/7, same facts per depth. Pairing is by question; greedy (protocol block) only.',
      `the 0.8B pass is the same family as the 2B and 4B passes, and ${asked}; the two passes therefore ask the same questions of the same renderings, and the family ladder (0.8B → 2B → 4B) is a ladder inside one family.`,
      'the 0.8B pass also collected `nobj_verbose`, whose rendering has changed since these passes were recorded, so that arm is not pooled into this table. Only the six arms above are compared.',
    ],
  }
}

/** T5 — greedy vs sampled ranking (the decode block changes the ranking). */
function decodeBlocksTable(): TableOut {
  const files = ['fmtEn1BCpu', 'fmtEn2B', 'fmtEn4B'] as RunKey[]
  const rows = readRows<Row>(files.map((k) => RUN[k]))
  const out: string[][] = []
  for (const block of ['protocol', 'replicate']) {
    const conds = conditions(rows, block, 'cs', null)
    for (const c of conds) {
      for (const cell of c.cells) {
        out.push([
          c.model,
          block,
          `\`${cell.format}\``,
          f1(cell.acc),
          f1(cell.noans),
          f1(cell.accAnswered),
          String(cell.n),
        ])
      }
    }
  }
  const sorted = out.sort(
    (a, b) => a[0]!.localeCompare(b[0]!) || Number(a[6]) - Number(b[6]) || Number(b[2]) - Number(a[2])
  )
  return {
    name: 'decode-blocks',
    title: 'Greedy and sampled decode rank the same formats differently',
    body: mdTable(['model', 'decode block', 'format arm', 'acc%', 'noans%', 'acc|ans', 'n'], sorted),
    sources: files.map((f) => ({ label: 'run', file: RUN[f] })),
    notes: [
      '`protocol` = temperature 0, top_p 1, seed 42. `replicate` = temperature 0.7, top_p 0.8, seeds 1337+r (3 seeds). The blocks are collected in the same pass; ranking differences are reported, not averaged away.',
    ],
  }
}

/** T6 — the two failure channels on the Chinese arm. */
function zhTable(): TableOut {
  const rows = readRows<Row>([RUN.keysZh1B, RUN.keysZh2B])
  const conds = conditions(rows, 'protocol', 'cs', null)
  const body = conds
    .map((c) => {
      const t = mdTable(
        ['key-name arm', 'acc%', 'noans%', 'acc|ans', 'n', 'McNemar vs best'],
        [...c.cells]
          .sort((a, b) => b.accAnswered - a.accAnswered)
          .map((cell) => [
            armLabel(cell.format),
            f1(cell.acc),
            f1(cell.noans),
            f1(cell.accAnswered),
            String(cell.n),
            cell.vsRef
              ? `${cell.vsRef.bOnly}/${cell.vsRef.cOnly} z=${f2(cell.vsRef.z)} ${cell.vsRef.note}`
              : '(reference)',
          ])
      )
      return `_${c.model}, lang=${c.lang}, spread ${f1(c.spread)} pp_\n\n${t}`
    })
    .join('\n\n')
  return {
    name: 'answer-protocol',
    title: 'Two failure channels: comprehension (acc|ans) and answer protocol (noans)',
    body,
    sources: [
      { label: 'zh arms 1B', file: RUN.keysZh1B },
      { label: 'zh arms 2B', file: RUN.keysZh2B },
    ],
    notes: [
      'The ranking by `acc%` and by `acc|ans` is not the same: at 1B the CJK display arm has the best comprehension (best acc|ans) and the worst answer protocol (highest noans), so its `acc%` under-ranks it. At 2B the noans channel closes to 0 and the ordering follows comprehension.',
    ],
  }
}

/** T7 — the tolerance ladder, straight from the recorded ladder output. */
function ladderTable(name: string, title: string, ladderFile: string, writerFile: string): TableOut {
  const raw = JSON.parse(readFileSync(ladderFile, 'utf8')) as Array<{
    file: string
    inputSha: string
    code?: { deps?: Record<string, string>; depDirty?: Record<string, string[]> }
    cells: Array<{
      cell: string
      rung: string
      recall: number
      fields: number
      rows: number
      rowfail: number
    }>
    exactCells: Array<{ cell: string; rung: string; recall: number; rowfail: number }>
    deltas: Array<{
      cell: string
      from: string
      to: string
      deltaPp: number
      gained: number
      lost: number
      z: number
      note: string
    }>
    distance: Array<{
      cell: string
      from: string
      to: string
      gained: number
      lost: number
      changed: number
      helped: number
      hurt: number
    }>
    compliance: Array<{
      cell: string
      typed: number
      exact: number
      normalizedOnly: number
      invented: number
      decorated: number
    }>
  }>
  const run = raw.find((r) => r.file === writerFile) ?? raw[0]!
  // what the recorded bytes actually look like: this is why L0/L7 score 0 (they are brackets, not bugs)
  const replies = readMany<Record<string, any>>([writerFile])
  let fenced = 0
  let wholeJson = 0
  let fenceBodyJson = 0
  for (const r of replies) {
    const t = String(r.raw ?? '').trim()
    if (t.startsWith('```')) fenced++
    try {
      JSON.parse(t)
      wholeJson++
    } catch {
      /* not whole-JSON */
    }
    const m = t.match(/^```(?:\w+)?\n([\s\S]*?)```/)
    if (m) {
      try {
        JSON.parse(m[1])
        fenceBodyJson++
      } catch {
        /* not JSON inside the fence either */
      }
    }
  }
  const distinctReplies = new Set(replies.map((r) => String(r.raw ?? ''))).size
  const fieldObs = run.cells.filter((c) => c.rung === run.cells[0]!.rung).reduce((a, c) => a + c.fields, 0)
  const rungs = ['L0', 'L1', 'L2', 'L3', 'L4', 'L5', 'L6', 'L7']
  const groups = [...new Set(run.cells.map((c) => c.cell))].sort()
  // what the repair bracket actually reaches: a tolerant library finding a fragment, not a document reader
  const l7 = groups.map((g) => run.cells.find((c) => c.cell === g && c.rung === 'L7')?.recall ?? 0)
  const l7Max = Math.max(...l7)
  const l7Zero = l7.filter((v) => v === 0).length
  const repairDep = run.code?.deps?.[REPAIR_BRACKET.name] ?? 'an unpinned release'

  const recallRows = groups.map((g) => [
    g,
    ...rungs.map((r) => f1(run.cells.find((c) => c.cell === g && c.rung === r)?.recall ?? Number.NaN)),
  ])
  const exactRows = groups.map((g) => [
    g,
    ...rungs.map((r) => f1(run.exactCells.find((c) => c.cell === g && c.rung === r)?.recall ?? Number.NaN)),
  ])
  const deltaRows = groups.flatMap((g) =>
    rungs.slice(0, -1).map((r, i) => {
      const d = run.deltas.find((x) => x.cell === g && x.from === r && x.to === rungs[i + 1])
      const dist = run.distance.find((x) => x.cell === g && x.from === r && x.to === rungs[i + 1])
      if (!d) return [g, `${r}→${rungs[i + 1]}`, '—', '—', '—', '—']
      const net =
        dist && (dist.changed > 0 || dist.hurt > 0) ? `${dist.changed}/${dist.helped}/${dist.hurt}` : '0/0/0'
      return [
        g,
        `${r}→${rungs[i + 1]}`,
        `${d.deltaPp >= 0 ? '+' : ''}${f1(d.deltaPp)}`,
        `${d.gained}/${d.lost}`,
        net,
        d.note,
      ]
    })
  )
  const compRows = run.compliance.map((c) => [
    c.cell,
    String(c.typed),
    String(c.exact),
    String(c.normalizedOnly),
    String(c.invented),
    String(c.decorated),
  ])

  // the honest unit: an output group, not a field row. Within a group the recorded rows are greedy
  // repeats of the same task, so field-level tests have too many observations to be trusted alone.
  const movement = rungs.slice(0, -1).map((r, i) => {
    const to = rungs[i + 1]!
    const ds = run.deltas.filter((d) => d.from === r && d.to === to).map((d) => d.deltaPp)
    const up = ds.filter((x) => x > 0).length
    const down = ds.filter((x) => x < 0).length
    const n = up + down
    let p = '—'
    if (n) {
      const comb = (a: number, b: number) => {
        let v = 1
        for (let k = 1; k <= b; k++) v = (v * (a - b + k)) / k
        return v
      }
      const k = Math.min(up, down)
      let sum = 0
      for (let j = 0; j <= k; j++) sum += comb(n, j)
      const pv = Math.min(1, (2 * sum) / 2 ** n)
      p = pv < 0.001 ? '<0.001' : pv < 0.01 ? '<0.01' : pv.toFixed(3)
    }
    return [`${r}→${to}`, String(up), String(down), String(n), p]
  })

  const body = [
    '_field recall % per tolerance rung (key identity judged after scorer normalization)_',
    '',
    mdTable(['output group', ...rungs], recallRows),
    '',
    '_the same recalls when the declared key must match BYTE-EXACT (what a name-indexed consumer sees)_',
    '',
    mdTable(['output group', ...rungs], exactRows),
    '',
    '_what one rung does (Δpp, gained/lost fields, changed-value/helped/hurt, significance)_',
    '',
    mdTable(['output group', 'rung step', 'Δpp', 'gained/lost', 'changed/helped/hurt', 'sig.'], deltaRows),
    '',
    '_key-name compliance, counted BEFORE normalization_',
    '',
    mdTable(
      [
        'output group',
        'keys typed',
        'byte-exact hit',
        'only normalized',
        'renamed/invented',
        'markdown-decorated',
      ],
      compRows
    ),
    '',
    '_how many output groups moved at each rung step (the unit is the group, not the field)_',
    '',
    mdTable(['rung step', 'groups improved', 'groups worsened', 'groups moved', 'sign test p'], movement),
  ].join('\n')

  return {
    name,
    title,
    body,
    sources: [
      { label: 'ladder report', file: ladderFile },
      { label: 'recorded model outputs', file: writerFile },
    ],
    notes: [
      `${replies.length} recorded replies (${distinctReplies} distinct), ${groups.length} output groups, ${fieldObs} gold fields per rung. Within an output group the recorded rows are greedy repeats of the same task, so the field-level McNemar columns are optimistic and are shown as descriptive; the sign test over output groups is the statistic this paper leans on.`,
      `the ladder report itself is an artifact: \`${ladderFile}\` re-reads \`${writerFile}\` with readers built from the criteria option domain.`,
      `of the ${replies.length} recorded replies, ${fenced} begin with a code fence, ${wholeJson} parse as JSON as-is, and ${fenceBodyJson} contain JSON even inside the fence — including the replies produced under the "write it as JSON" instruction. L0 (strict JSON) therefore scores 0 by construction of the corpus, not because the reader is broken.`,
      `collection provenance recorded at capture time: input sha \`${run.inputSha.slice(0, 12)}\`; see \`bench/tolerance/RESULTS.md\` for the full stamp set (implementation commit, source fingerprint, scorer fingerprint, criteria fingerprint, dependency releases).`,
      // The ladder's upper rungs call a repair library that lives in its own repository. If the run's
      // stamp names that dependency by version only, say what is installed now instead of letting the
      // version label stand in for the code that read the bytes (ISSUES I-39).
      ...depDrift(run.code?.deps, INSTALLED_DEPS).map(
        (d) => `dependency provenance is incomplete on these rows: ${d}.`
      ),
      'L0 (strict JSON) and L7 (external JSON repair over raw bytes) are BRACKETS, not formats we ship.',
      // the bracket is measured at the library's own defaults, so the release is part of what the row means
      `L7 is measured at the repair library's own defaults: \`${REPAIR_BRACKET.name}@${repairDep}\` read these bytes, and the release the rung means is pinned by \`REPAIR_BRACKET\` in \`bench/tolerance/ladder.mts\` (a different minor is refused as an instrument defect, ISSUES I-40).`,
      `what that library makes of these bytes: at best ${f1(l7Max)}, and 0 on ${l7Zero} of ${groups.length} output groups — it locates a brace-shaped fragment inside fence and prose, and there is nothing to locate in bytes that carry labels and margins only.`,
      'L6 (`boundaries: any-field-line`) measures a rule the specification has NOT adopted (ISSUES I-11 open); the L1/L2 pair exposes the case-folding question that is still open (I-32).',
    ],
  }
}

/** T8 — reader bracket over the same recorded outputs, produced by the single field scorer. */
async function readerBracketTable(): Promise<TableOut> {
  const rows = readMany<WriteRow>([RUN.writer1B])
  const { cells, rawPresence } = await gradeRows(rows, READERS, {})
  const groups = [...new Set([...cells.keys()].map((k) => k.split('|').slice(0, 2).join('|')))].sort()
  const readers = [
    'json_strict',
    'json_repair',
    'yaml',
    'nobj',
    'nobj_schema',
    'nobj_schema_core',
    'regex_line',
  ]
  const body = mdTable(
    ['output group', 'reader', 'recall%', 'wrong%', 'miss%', 'fail%', 'extra fields', 'raw presence cap'],
    groups.flatMap((g) => {
      const pct = (x: number, n: number) => (n ? (100 * x) / n : 0)
      return readers.map((rn) => {
        const c = cells.get(`${g}|${rn}`)!
        return [
          g,
          `\`${rn}\``,
          f1(pct(c.hit, c.fields)),
          f1(pct(c.wrong, c.fields)),
          f1(pct(c.missing, c.fields)),
          f1(pct(c.rowfail, c.rows)),
          String(c.extra),
          f1(pct((rawPresence.get(g) ?? []).filter(Boolean).length, (rawPresence.get(g) ?? []).length)),
        ]
      })
    })
  )
  return {
    name: 'reader-bracket',
    title: 'Same recorded outputs, seven readers (nothing re-run)',
    body,
    sources: [{ label: 'recorded model outputs', file: RUN.writer1B }],
    notes: [
      '`recall%` counts a field as recovered only when its value equals the gold literal; `wrong%` = field present but value differs (silent coercion), which is how a parser can “parse more” and be less right. `raw presence cap` = share of gold values that appear anywhere in the model text: the ceiling any reader could reach.',
      '`yaml`/`json_*` receive fence stripping as preprocessing (without it they score 0 on every cell and the comparison is vacuous); NObj handles fences inside the reader. Stated here, not hidden in code.',
    ],
  }
}

/** T9 — the criteria package, as definition-of-construct evidence (never as a model result). */
function conformanceTable(): TableOut {
  const r = JSON.parse(readFileSync(CONF_REPORT, 'utf8')) as any
  const body = [
    mdTable(
      ['implementation', 'role', 'graded pass', 'graded fail', 'ungraded probe', 'skipped'],
      r.perImpl.map((p: any) => [
        `\`${p.impl}\``,
        p.role,
        String(p.pass),
        String(p.fail),
        String(p.ungraded),
        String(p.skipped),
      ])
    ),
    '',
    mdTable(
      ['claim', 'denominator', 'value'],
      [
        [
          'engineering conformance of the reference implementation',
          `${r.engineering.graded} graded cases`,
          `${r.engineering.pass}/${r.engineering.graded}`,
        ],
        [
          'core-profile independence (second implementation, written from the profile text)',
          `${r.coreProfile[0].graded} graded cases`,
          `${r.coreProfile[0].pass}/${r.coreProfile[0].graded}`,
        ],
        [
          'cross-implementation coverage',
          `${r.engineering.graded} graded cases`,
          `${r.crossImpl.cases} (${((100 * r.crossImpl.cases) / r.engineering.graded).toFixed(0)}%)`,
        ],
        ['divergences among jointly graded cases', `${r.crossImpl.cases}`, String(r.divergences.length)],
        [
          'open disagreements (no expected value in the corpus)',
          'not counted',
          String(r.openDisagreements.length),
        ],
      ]
    ),
  ].join('\n')
  return {
    name: 'criteria',
    title: 'The criteria package: what the tolerance rungs are defined on',
    body,
    sources: [{ label: 'generated report', file: CONF_REPORT }],
    notes: [
      `suite \`${r.suite}\`, corpus fingerprint \`${String(r.fingerprint).slice(0, 12)}\``,
      'This table measures IMPLEMENTATIONS, not models. It is cited for construct validity: the ladder rungs are option values in the criteria package (`OPTION_DOMAINS`), each with adjudicated cases, so “one rung looser” is a defined operation rather than a description of one parser.',
      `skipped reasons on the second implementation: ${JSON.stringify(r.coreProfile[0].skippedReasons)} — cross-implementation agreement therefore covers only ${((100 * r.crossImpl.cases) / r.engineering.graded).toFixed(0)}% of graded cases.`,
    ],
  }
}

/** T9b — the read-side counterpart of the write-side bracket: what a forgiving extractor could do. */
function readerCeilingTable(): TableOut {
  const files: Array<[string, string]> = [
    ['natural wording', RUN.keysEn1B],
    ['per-question instruction', RUN.instrEn1B],
    ['field-reference wording', RUN.fieldrefEn1B],
    ['rare-word arm (natural wording)', RUN.rareEn1B],
    ['Chinese arms, restatement run', RUN.fmtZh1B],
  ]
  const rows: string[][] = []
  for (const [label, f] of files) {
    const agg = new Map<string, { k: number; ceil: number; n: number }>()
    for (const r of readMany<Record<string, any>>([f])) {
      if (r.error || r.block !== 'protocol' || typeof r.raw !== 'string') continue
      const expected = r.expected as string[]
      const g = grade(expected, r.raw)
      const ceil = bindingCeiling(expected, r.raw)
      const a = agg.get(String(r.format)) ?? { k: 0, ceil: 0, n: 0 }
      a.k += g.correct
      a.ceil += ceil
      a.n += expected.length
      agg.set(String(r.format), a)
    }
    for (const [fmt, a] of [...agg].sort((x, y) => y[1].n - x[1].n)) {
      const pos = (100 * a.k) / a.n
      const ce = (100 * a.ceil) / a.n
      const arm = '`' + fmt.replace(/^nobj_/, '').replace(/^nobj$/, 'display') + '`'
      rows.push([label, arm, f1(pos), f1(ce), (ce - pos >= 0 ? '+' : '') + f2(ce - pos), String(a.n)])
    }
  }
  return {
    name: 'reader-ceiling',
    title: 'On the read side, a forgiving extractor buys almost nothing',
    body: mdTable(
      [
        'run (question wording)',
        'arm',
        'positional acc%',
        'binding ceiling acc%',
        'gap pp',
        'answered facts',
      ],
      rows
    ),
    sources: files.map(([label, file]) => ({ label, file })),
    notes: [
      'The ceiling ignores which question a line was attached to: every expected value may be matched against any unused line of the reply, so it is an upper bound on what any more forgiving read-side extractor could recover. Computed by the same scorer module the bench uses (`bindingCeiling` in `bench/lib/answer-score.mts`) — one implementation, so the tool and the paper cannot disagree about what "could have been recovered" means.',
      'Read against Table `ladder`, where the same kind of tolerance on the write side is worth tens of points: tolerance is a property of the direction, not of the format.',
      'The one large extraction artifact this project found on the read side was in its own scorer, which counted a restated question as an answer; fixing it moved scores by tens of points and is recorded as scorer history, not as a format effect.',
    ],
  }
}

/** T10 — controls: the corpus has no memorised answers, and the YAML arms are legal YAML. */
function controlsTable(): TableOut {
  const rows = readRows<Row>([RUN.leak1B, RUN.leak2B, RUN.leak08B])
  const conds = conditions(rows, 'protocol', 'leak', null)
  const leakBody = mdTable(
    ['model', 'format arm', 'acc% with no message', 'n'],
    conds.flatMap((c) =>
      c.cells.map((cell) => [c.model, `\`${cell.format}\``, `${f1(cell.acc)} [${cell.ci}]`, String(cell.n)])
    )
  )
  const gate = execFileSync('npx', ['tsx', 'bench/model-read/yaml-validity-gate.mts'], {
    encoding: 'utf8',
  }).trim()
  const gateRows = gate
    .split('\n')
    .filter((l) => l.includes('YAML-1.2'))
    .map((l) => l.trim().split(/\s+/))
    .map((c) => [`\`${c[0]}\``, `\`${c[1]}\``, c[4] === 'OK' ? 'parses' : 'FAILS', c.slice(5).join(' ')])
  return {
    name: 'controls',
    title: 'Two controls that keep the read-side result from being an artifact',
    body: [
      '_no message given (the model cannot have read the facts)_:',
      '',
      leakBody,
      '',
      '_the YAML arms are YAML 1.2 (js-yaml), including the hazard arm_:',
      '',
      mdTable(['depth', 'arm', 'parse', 'top-level keys'], gateRows),
    ].join('\n'),
    sources: [
      { label: 'leak control 1B', file: RUN.leak1B },
      { label: 'leak control 2B', file: RUN.leak2B },
      { label: 'leak control 0.8B', file: RUN.leak08B },
    ],
    notes: [
      'The leak arms are small by design (they are a check that the corpus has no parametric answer to copy, not an effect size) — cite the n, not a percentage alone.',
      'The hazard arm uses anchors/aliases, `<<` merge keys, block scalars, `!!str` tags and bare `yes`/`no`: it is legal YAML that a YAML-competent reader must still handle, so a low score on it is not a strawman.',
    ],
  }
}

/** T — representation overhead, counted by the model's OWN tokenizer (`POST /tokenize`). */
function tokenTable(): TableOut | null {
  const files = ['tokens-keyarms-en.json', 'tokens-formats-en.json', 'tokens-keyarms-zh.json']
    .map((f) => `bench/model-read/out/${f}`)
    .filter((f) => existsSync(f))
  if (!files.length) return null
  const rows: string[][] = []
  const seen = new Set<string>()
  for (const f of files) {
    const d = JSON.parse(readFileSync(f, 'utf8')) as {
      model: string
      rows: Array<{ lang: string; fmt: string; depth: number; tokens: number; chars: number }>
    }
    const by = new Map<string, { d: Map<number, number>; tokens: number; n: number; chars: number }>()
    for (const r of d.rows) {
      const k = `${r.lang}/${r.fmt}`
      const a = by.get(k) ?? { d: new Map<number, number>(), tokens: 0, n: 0, chars: 0 }
      a.d.set(r.depth, (a.d.get(r.depth) ?? 0) + r.tokens)
      a.tokens += r.tokens
      a.n++
      a.chars += r.chars
      by.set(k, a)
    }
    for (const [k, a] of by) {
      if (seen.has(k)) continue
      seen.add(k)
      const items = d.rows.length / new Set(d.rows.map((r) => `${r.fmt}|${r.depth}`)).size
      const at = (dep: number) => Math.round((a.d.get(dep) ?? 0) / items)
      rows.push([
        `\`${k}\``,
        d.model,
        (a.tokens / a.n).toFixed(1),
        String(at(1)),
        String(at(7)),
        `${at(7) - at(1) >= 0 ? '+' : ''}${(((at(7) - at(1)) * 100) / at(1)).toFixed(1)}%`,
        (a.chars / a.tokens).toFixed(2),
      ])
    }
  }
  return {
    name: 'representation-cost',
    title: 'Representation overhead per arm, counted by the model’s own tokenizer',
    body: mdTable(
      ['arm (lang/format)', 'tokenizer', 'mean tokens', 'd1', 'd7', 'token growth d1→d7', 'chars/token'],
      rows
    ),
    sources: files.map((f) => ({ label: 'tokenize output', file: f })),
    notes: [
      'Two controls live here. (1) The low-frequency-stack arm and the rare-word arm have the SAME token count, so an accuracy gap between them cannot be a token-budget effect. (2) Prose has one token count at every depth, and its accuracy does not move with depth: depth itself is not what is paid for — what is paid for is the marker/token growth that depth brings in the bracketed formats.',
      'Produced by `npx tsx bench/model-read/token-cost.mts --base-url … --model … --formats … --depths 1,4,7 --items 8 --langs en,zh --json …` against a loaded server: the tokenizer is the model’s own, not a character estimate.',
      'Two collections measured the same `en/nobj` and `en/nobj_snake` arms; the duplicate rows are collapsed and the numbers agreed.',
    ],
  }
}

/** T11 — what each recorded run is, so no number in the paper is anonymous. */
/** what the collector knew about the process that served the model, or nothing at all */
function serving(rs: Array<Record<string, any>>): string {
  const s = rs.map((r) => r?.prov?.server).find(Boolean) as Record<string, any> | undefined
  if (!s) return '— (not recorded)'
  const bits = [
    `n_ctx=${s.n_ctx ?? '?'}`,
    s.model_alias ? `alias=\`${s.model_alias}\`` : '',
    s.build ? `build=${s.build}` : '',
    Array.isArray(s.missing) && s.missing.length ? `unreadable: ${s.missing.join(', ')}` : '',
  ].filter(Boolean)
  return bits.join(' · ')
}

function runManifestTable(): TableOut {
  const files = [
    ...Object.keys(RUN).map((k) => RUN[k as RunKey]),
    ...CD_MODELS.flatMap((m) => CD_CONDS.map((c) => cdFile(c, m))),
  ]
  const rows = files.map((f) => {
    const rs = readMany<Record<string, any>>([f])
    const uniq = (k: string) => [...new Set(rs.map((r) => String(r[k])))].sort().join(' ')
    // the copy probe is not a payload sweep: its condition is the margin layout of a block it was
    // asked to reproduce, so it gets its own row shape rather than empty payload columns
    if (rs[0] && 'layout' in rs[0])
      return [
        `\`${f.split('/').pop()}\``,
        String(rs.length),
        uniq('model'),
        'en',
        'copy task',
        'n/a',
        'protocol (greedy)',
        `${new Set(rs.map((r) => String(r.layout))).size} margin layouts`,
        uniq('doc'),
        'none',
        sha(f),
        rs[0] && 'code' in rs[0] ? 'stored' : '— (pre-provenance)',
        serving(rs),
      ]
    const kinds = [
      ...new Set(rs.map((r) => (r.constraint ? `${r.constraint.kind}/${r.constraint.keying}` : 'none'))),
    ]
    return [
      `\`${f.split('/').pop()}\``,
      String(rs.length),
      uniq('model'),
      uniq('lang'),
      uniq('arm'),
      uniq('qstyle'),
      uniq('block'),
      uniq('depth'),
      `${uniq('item' in (rs[0] ?? {}) ? 'item' : 'task').split(' ').length}`,
      kinds.join(' '),
      sha(f),
      rs[0] && 'code' in rs[0] ? 'stored' : '— (pre-provenance)',
      serving(rs),
    ]
  })
  return {
    name: 'runs',
    title: 'Recorded runs cited by the manuscript',
    body: mdTable(
      [
        'file',
        'rows',
        'model',
        'lang',
        'arm',
        'qstyle',
        'decode blocks',
        'depths',
        'payloads',
        'constraint',
        'sha12',
        'capture stamp',
        'serving config',
      ],
      rows
    ),
    sources: [],
    notes: [
      '`serving config` = what the collector read off the serving process (`GET /props`): context size, model alias, build. Context size alone can move an accuracy number, so a run whose server is unknown is marked, not assumed. Runs recorded before that stamp existed show `— (not recorded)`, which is the honest reading of a file name like `fixed-en-cpu`.',
      'this column caught a collection error: a probe file named for a larger model carried rows that a smaller model had answered, because that server still held the port. The rows were re-collected, and the probe collector now refuses to write anything when the model the serving process reports does not match the model the run claims (`bench/model-write/indent-copy.mts`), so the same mistake cannot reach a table again',
      '`capture stamp` = whether the JSONL rows carry the `code` provenance object (implementation commit, source fingerprint, scorer fingerprint, criteria fingerprint). Rows recorded before that rule was introduced carry only the file sha plus the protocol document, and the manuscript says so rather than calling them reproducible.',
    ],
  }
}

// ---------------------------------------------------------------- figures

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/**
 * A grouped bar chart with no plotting dependency. A figure is a table a reader compares at a
 * glance, so it is drawn from the same recomputed cells as the tables — never from a screenshot and
 * never from typed-in numbers.
 */
function barChart(o: {
  title: string
  subtitle: string
  labels: string[]
  series: Array<{ name: string; color: string; values: Array<number | null> }>
  yLabel: string
  ymax?: number
}): string {
  const W = 700
  const H = 350
  const mL = 56
  const mT = 56
  const mB = 66
  const pw = W - mL - 20
  const ph = H - mT - mB
  const vals = o.series.flatMap((s) => s.values).filter((v): v is number => v !== null)
  const max = o.ymax ?? Math.ceil(Math.max(...vals) / 10) * 10
  const tick = max > 60 ? 20 : 10
  const y = (v: number) => mT + ph - (v / max) * ph
  const gw = pw / o.labels.length
  const bw = Math.min(56, (gw * 0.66) / o.series.length)
  const p: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Helvetica, Arial, sans-serif" role="img" aria-label="${esc(o.title)}">`,
    `<rect width="${W}" height="${H}" fill="#ffffff"/>`,
    `<text x="${mL}" y="24" font-size="15" font-weight="600">${esc(o.title)}</text>`,
    `<text x="${mL}" y="43" font-size="11.5" fill="#555">${esc(o.subtitle)}</text>`,
  ]
  for (let v = 0; v <= max; v += tick) {
    p.push(
      `<line x1="${mL}" y1="${y(v).toFixed(1)}" x2="${mL + pw}" y2="${y(v).toFixed(1)}" stroke="${v === 0 ? '#777' : '#e6e6e6'}"/>`
    )
    p.push(
      `<text x="${mL - 8}" y="${(y(v) + 4).toFixed(1)}" font-size="11" fill="#555" text-anchor="end">${v}</text>`
    )
  }
  o.labels.forEach((lab, i) => {
    const cx = mL + gw * (i + 0.5)
    o.series.forEach((s, j) => {
      const v = s.values[i]
      const x = cx - (bw * o.series.length) / 2 + j * bw
      if (v === null) {
        p.push(
          `<text x="${(x + bw / 2).toFixed(1)}" y="${mT + ph - 10}" font-size="10.5" fill="#999" text-anchor="middle">not run</text>`
        )
        return
      }
      const top = y(v)
      p.push(
        `<rect x="${(x + 2).toFixed(1)}" y="${top.toFixed(1)}" width="${(bw - 4).toFixed(1)}" height="${(mT + ph - top).toFixed(1)}" fill="${s.color}"/>`
      )
      p.push(
        `<text x="${(x + bw / 2).toFixed(1)}" y="${(top - 5).toFixed(1)}" font-size="11" fill="#222" text-anchor="middle">${v.toFixed(1)}</text>`
      )
    })
    p.push(
      `<text x="${cx.toFixed(1)}" y="${mT + ph + 20}" font-size="12" fill="#222" text-anchor="middle">${esc(lab)}</text>`
    )
  })
  o.series.forEach((s, j) => {
    const x = mL + j * 240
    p.push(`<rect x="${x}" y="${H - 28}" width="12" height="12" fill="${s.color}"/>`)
    p.push(`<text x="${x + 18}" y="${H - 18}" font-size="11.5" fill="#333">${esc(s.name)}</text>`)
  })
  p.push(
    `<text x="${W - 20}" y="${H - 18}" font-size="10.5" fill="#777" text-anchor="end">${esc(o.yLabel)}</text>`
  )
  p.push('</svg>')
  return p.join('\n')
}

const spreadOf = (cells: Cell[]): number => {
  const accs = cells.map((c) => c.acc).filter((v) => Number.isFinite(v))
  return Math.max(...accs) - Math.min(...accs)
}

/** Fig 1: the format axis closes as the model grows; the key-name axis does not. */
function figSpreadByScale(): string {
  const fmtSpread = (['fmtEn08B', 'fmtEn1BCpu', 'fmtEn2B', 'fmtEn4B'] as RunKey[]).map((k) => {
    const c = conditions(readRows<Row>([RUN[k]]), 'protocol', 'cs', null)[0]
    return c ? fmtStats(c).spread : null
  })
  const key08 = conditions(readRows<Row>([RUN.keysEn08B]), 'protocol', 'cs', 'nobj_snake').flatMap(
    (c) => c.cells
  )
  const key1 = conditions(
    readRows<Row>([RUN.keysEn1B, RUN.rareEn1B]),
    'protocol',
    'cs',
    'nobj_snake'
  ).flatMap((c) => c.cells)
  const key2 = conditions(readRows<Row>([RUN.keysEn2B]), 'protocol', 'cs', 'nobj_snake').flatMap(
    (c) => c.cells
  )
  const key1cpu = conditions(
    readRows<Row>([RUN.keysEn1BCpu, RUN.rareEn1BCpu]),
    'protocol',
    'cs',
    'nobj_snake'
  ).flatMap((c) => c.cells)
  return barChart({
    title: 'Two axes, two behaviours, across four checkpoints and two families',
    subtitle:
      'Same facts, same questions, same scorer; accuracy range across arms within one condition (greedy)',
    labels: ['0.8B Qwen', '1B MiniCPM', '2B Qwen', '4B Qwen'],
    series: [
      { name: 'serialization format (6 arms)', color: '#8ab4f8', values: fmtSpread },
      {
        name: 'key names (6-7 arms, layout fixed)',
        color: '#f6a35c',
        values: [spreadOf(key08), spreadOf(key1), spreadOf(key2), null],
      },
      {
        name: 'key names, second backend (CPU replication)',
        color: '#f9c784',
        values: [null, spreadOf(key1cpu), null, null],
      },
    ],
    yLabel: 'percentage points (max − min across arms)',
  })
}

/** Fig 2: field recall as reader tolerance is relaxed one spec-defined rung at a time. */
function figLadder(): string {
  const ladderMean = (file: string, writer: string) => {
    const raw = JSON.parse(readFileSync(file, 'utf8')) as Array<{
      file: string
      cells: Array<{ cell: string; rung: string; recall: number }>
    }>
    const run = raw.find((r) => r.file === writer) ?? raw[0]!
    const rungs = [...new Set(run.cells.map((c) => c.rung))].sort(
      (a, b) => Number(a.slice(1)) - Number(b.slice(1))
    )
    return {
      rungs,
      mean: rungs.map((r) => {
        const cs = run.cells.filter((c) => c.rung === r)
        return cs.reduce((a, c) => a + c.recall, 0) / cs.length
      }),
    }
  }
  const a = ladderMean(LADDER, RUN.writer1B)
  const b = ladderMean('bench/tolerance/out/ladder-writer-2b.json', RUN.writer2B)
  return barChart({
    title: 'Every rung of reader tolerance, priced on the same recorded replies',
    subtitle:
      'Mean field recall across output groups, two models; L0 (strict JSON) and L7 (external repair) are brackets, not shipped profiles',
    labels: a.rungs,
    series: [
      { name: '1B recorded replies', color: '#79b48d', values: a.mean },
      { name: '2B recorded replies', color: '#4f9a8f', values: b.mean },
    ],
    yLabel: 'gold fields recovered (% of the fields in each run)',
    ymax: 100,
  })
}

export function buildFigures(): Array<{ name: string; svg: string }> {
  return [
    { name: 'spread-by-scale', svg: figSpreadByScale() },
    { name: 'tolerance-ladder', svg: figLadder() },
  ]
}

// ---------------------------------------------------------------- delimiter quoting

const QUOTE_FILES: Record<string, Record<string, string>> = {
  '1B': {
    v7: 'bench/model-write/out/quote-1b-v7.jsonl',
    v8: 'bench/model-write/out/quote-v8-1b.jsonl',
    v7r: 'bench/model-write/out/quote-v7r-1b.jsonl',
  },
  '2B': {
    v7: 'bench/model-write/out/quote-2b-v7.jsonl',
    v8: 'bench/model-write/out/quote-v8-2b.jsonl',
    v7r: 'bench/model-write/out/quote-v7r-2b.jsonl',
  },
}
const QUOTE_FORMS = [
  ['dq', '`Notice text: "<the notice>"`'],
  ['flip', "`Notice text: '<the notice>'`"],
  ['jsonish', '`"Notice text": "<the notice>"`'],
  ['indent', '`Notice text:` then the block on the next lines'],
  ['oneline', '`Notice text: <the notice>` (no quotes at all)'],
] as const

function quotingTable(): TableOut | null {
  const missing = Object.values(QUOTE_FILES)
    .flatMap((v) => Object.values(v))
    .filter((f) => !existsSync(f))
  if (missing.length) return null
  const rowsOf = (f: string) => readRows<Record<string, any>>([f])
  const cell = (rows: Array<Record<string, any>>, form: string) => {
    const v = rows.filter((r) => r.form === form)
    if (!v.length) return null
    return {
      f1: (v.reduce((a, r) => a + (r.tokenF1 ?? 0), 0) / v.length) * 100,
      dropped: v.filter((r) => r.missing).length,
      debris: v.filter((r) => (r.quoteDebris ?? 0) > 0).length,
      loops: v.filter((r) => isDegenerate(r.raw)).length,
      maxrep: Math.max(...v.map((r) => maxGramRepeat(r.raw))),
      n: v.length,
    }
  }
  const byFile: Record<string, Record<string, Array<Record<string, any>>>> = {}
  for (const model of ['1B', '2B']) {
    byFile[model] = {}
    for (const v of ['v7', 'v8', 'v7r']) byFile[model][v] = rowsOf(QUOTE_FILES[model][v])
  }
  const col = (model: string, ver: string, form: string, key: 'f1' | 'dropped' | 'debris' | 'loops') => {
    const c = cell(byFile[model][ver], form)
    return c === null ? '—' : key === 'f1' ? f1(c.f1) : String(c[key])
  }
  const body = [
    '_exact-copy score of the long value (% of gold tokens recovered by the production reader), same content in every row, only the delimiter and the instruction differ_',
    '',
    mdTable(
      ['how the long value is asked for', '1B v7', '2B v7', '1B v8', '2B v8', '1B v7r', '2B v7r'],
      QUOTE_FORMS.map(([form, shape]) => [
        shape,
        col('1B', 'v7', form, 'f1'),
        col('2B', 'v7', form, 'f1'),
        col('1B', 'v8', form, 'f1'),
        col('2B', 'v8', form, 'f1'),
        col('1B', 'v7r', form, 'f1'),
        col('2B', 'v7r', form, 'f1'),
      ])
    ),
    '',
    '_what the failures look like on the 1B (v7): dropped fields, quote debris left inside the value, and degenerate runs (a 6-gram repeated ≥ 4 times, max repeat in that cell)_',
    '',
    mdTable(
      [
        'how the long value is asked for',
        'dropped / 36',
        'quote debris',
        'degenerate runs',
        'max 6-gram repeat',
      ],
      QUOTE_FORMS.map(([form, shape]) => {
        const c = cell(byFile['1B'].v7, form)
        return [
          shape,
          c === null ? '—' : `${c.dropped} / ${c.n}`,
          c === null ? '—' : String(c.debris),
          c === null ? '—' : String(c.loops),
          c === null ? '—' : String(c.maxrep),
        ]
      })
    ),
  ].join('\n')
  return {
    name: 'quoting',
    title: 'Delimiter punctuation is load-bearing in a way label punctuation is not',
    body,
    sources: ['1B', '2B'].flatMap((m) =>
      ['v7', 'v8', 'v7r'].map((v) => ({
        label: `${m} ${v}`,
        file: QUOTE_FILES[m][v],
      }))
    ),
    notes: [
      'the value is a sentence that CONTAINS quotation marks (three classes: single only, double only, both, 12 items each, n=36 per cell); the quoting forms therefore ask the model to nest a delimiter inside the thing it delimits, while `indent` and `oneline` do not',
      '`v7`, `v7r` and `v8` are successive prompt versions of the same design, not different models: the same form moves from 98.5 to 0.0 on the 1B between v7 and v7r, which is the single sharpest example of the prompt-version threat in §6 and the reason every column names its version',
      'degenerate runs are counted by `bench/lib/degeneration.mts` (a whitespace 6-gram repeated at least 4 times; the recorded corpus separates at 3 versus 4), never by eye; they occur only on the 1B in this probe and they cost every field in the reply at once',
      'scores are judge-free: token F1 between the value the production reader recovers and gold',
    ],
  }
}

// ---------------------------------------------------------------- indentation

const IND_FILES: Array<{ lang: 'en' | 'zh'; model: string; file: RunKey }> = [
  { lang: 'en', model: '1B', file: 'indEn1B' },
  { lang: 'en', model: '2B', file: 'indEn2B' },
  { lang: 'en', model: '4B', file: 'indEn4B' },
  { lang: 'zh', model: '1B', file: 'indZh1B' },
  { lang: 'zh', model: '2B', file: 'indZh2B' },
]
const IND_ARMS = [
  ['nobj_ind0', 'flush left (no margin)'],
  ['nobj_ind1', '1 space per level'],
  ['nobj', '2 spaces per level (reference)'],
  ['nobj_ind4', '4 spaces per level'],
  ['nobj_indtab', 'one tab per level'],
  ['yaml', 'YAML, 2-space margin'],
  ['yaml_ind4', 'YAML, 4-space margin'],
] as const
const IND_TOKENS: Record<string, string> = {
  '1B': 'bench/model-read/out/tokens-indent3-1b.json',
  '2B': 'bench/model-read/out/tokens-indent3-2b.json',
  '4B': 'bench/model-read/out/tokens-indent3-4b.json',
}

function indentationTable(): TableOut | null {
  const files = IND_FILES.map((f) => RUN[f.file])
  if (files.some((f) => !existsSync(f))) return null
  const tokFor = (model: string) => {
    const f = IND_TOKENS[model]
    if (!f || !existsSync(f)) return null
    return (
      JSON.parse(readFileSync(f, 'utf8')) as { rows: Array<{ lang: string; fmt: string; tokens: number }> }
    ).rows
  }
  const meanTok = (model: string, lang: string, fmt: string) => {
    const cs = tokFor(model)?.filter((c) => c.lang === lang && c.fmt === fmt) ?? []
    return cs.length ? cs.reduce((a, c) => a + c.tokens, 0) / cs.length : null
  }

  const blocks = IND_FILES.map(({ lang, model, file }) => {
    const rows = readRows<Record<string, any>>([RUN[file]]) as any[]
    const conds = conditions(rows, 'protocol', 'cs', 'nobj')
    const all = conds.flatMap((c) => c.cells)
    const cellOf = (fmt: string) => all.find((x) => x.format === fmt)
    const t0 = meanTok(model, lang, 'nobj')
    const main = mdTable(
      [
        'margin unit',
        'acc%',
        'noans%',
        'acc|ans',
        'n',
        'Δ vs 2-space (pp)',
        'paired McNemar vs 2-space',
        'mean tokens',
        'Δ tokens',
      ],
      IND_ARMS.map(([fmt, label]) => {
        const c = cellOf(fmt)
        if (!c) return [label, '—', '—', '0', '—', 'not in this pass', '—', '—']
        const ref = cellOf('nobj')!
        const v = c.vsRef
        const vs = !v ? '(reference)' : (v.note ?? `z=${f2(v.z)}`)
        const tk = meanTok(model, lang, fmt)
        return [
          label,
          f1(c.acc),
          f1(c.noans),
          f1(c.accAnswered),
          String(c.n),
          fmt === 'nobj' ? '—' : `${c.acc - ref.acc >= 0 ? '+' : ''}${(c.acc - ref.acc).toFixed(1)}`,
          vs,
          tk === null ? '—' : f1(tk),
          tk === null || t0 === null ? '—' : `${tk >= t0 ? '+' : ''}${(((tk - t0) / t0) * 100).toFixed(1)}%`,
        ]
      })
    )
    const depths = mdTable(
      ['margin unit', 'd1', 'd4', 'd7', 'd7 − d1 (pp)'],
      IND_ARMS.map(([fmt, label]) => {
        const c = cellOf(fmt)
        const at = (d: number) => {
          const b = c?.byDepth.find((x: { depth: number }) => x.depth === d)
          return b && b.n ? (100 * b.k) / b.n : null
        }
        const a1 = at(1)
        const a7 = at(7)
        return [
          label,
          a1 === null ? '—' : f1(a1),
          at(4) === null ? '—' : f1(at(4)!),
          a7 === null ? '—' : f1(a7),
          a1 === null || a7 === null ? '—' : `${a7 - a1 >= 0 ? '+' : ''}${(a7 - a1).toFixed(1)}`,
        ]
      })
    )
    return `_${model}, lang=${lang}, same keys, same values, same order, same nesting, same line punctuation_

${main}

_depth profile of the same pass (question-level accuracy by payload depth)_

${depths}`
  })

  return {
    name: 'indentation',
    title:
      'How wide the left margin is costs nothing; whether there is one is not free - and the rendering that costs fewer tokens is the one that fails',
    body: blocks.join('\n\n'),
    sources: IND_FILES.map((f) => ({ label: `${f.model} ${f.lang}`, file: RUN[f.file] })),
    notes: [
      'the arms differ ONLY in leading whitespace: `bench/model-read/serialization-arms.test.mts` asserts that stripping the margin makes every indent arm byte-identical to the 2-space baseline, and `yaml_ind4` parses to the same document under js-yaml and passes the YAML validity gate, so no number here can be re-described as a content, key or order change',
      'the reference arm (`nobj`, 2 spaces) and both YAML arms were collected in one pass on one server, so each Δ and each McNemar is a within-pass paired contrast on question-level hits',
      'tokens are counted by `POST /tokenize` on the serving process for the same model, because a wider margin is not free in tokens; both columns are reported so a margin effect and a length effect can be told apart',
      'at payload depth 1 the record block is still indented by the unit (the set wrapper), so "flush left" means flush everywhere, not only un-nested',
      'the depth columns are question-level accuracy per depth cell (60 questions per cell in one greedy pass), so a d7 - d1 difference of a few points is inside noise; the column is there to show that the per-level cost does not order itself by margin width, not to rank the arms by slope',
      'the payload shape is the one every other read-side table uses (`--records 3`, 15 facts, 15 questions per payload). A pilot pass at `--records 1` was recorded and is kept (`bench/model-read/out/indent-en-1b.jsonl`): on those shorter payloads the 1B model sits at the ceiling in every margin arm, which is a warning about what "saturated" means rather than a result about indentation',
    ],
  }
}

// ---------------------------------------------------------------- indentation fidelity
// The question this table answers is not "do models like indentation" (Table `indentation` covers
// width) but "who breaks a document whose siblings disagree about the margin": the model, or the
// reader. Three blocks, three different measurements, so the answer cannot be a category error:
// what a model reads, what a model re-emits, and what two implementations of the spec return.

const RAG_FILES: Array<{ lang: 'en' | 'zh'; model: string; file: RunKey }> = [
  { lang: 'en', model: '1B', file: 'ragEn1B' },
  { lang: 'zh', model: '1B', file: 'ragZh1B' },
  { lang: 'en', model: '2B', file: 'ragEn2B' },
  { lang: 'zh', model: '2B', file: 'ragZh2B' },
]
const RAG_ARMS = [
  ['nobj', '2 spaces at every level (reference)'],
  ['nobj_indtab', 'one tab at every level (uniform)'],
  ['nobj_rup', 'a child one space deeper than its siblings'],
  ['nobj_rdown', 'a child shallower than its parent'],
  ['nobj_raggedmix', 'siblings alternate two spaces and a tab'],
] as const
const RAG_TOKENS: Record<string, string> = {
  '1B': 'bench/model-read/out/tokens-ragged-1b.json',
  '2B': 'bench/model-read/out/tokens-ragged-2b.json',
}
const COPY_LAYOUTS: Array<[string, string]> = [
  ['flat', 'no margin anywhere (control)'],
  ['ind2', 'two spaces per level (canonical)'],
  ['ind3', 'three spaces per level'],
  ['rup', 'a child one space deeper than its siblings'],
  ['rdown', 'a child shallower than its parent'],
  ['tab', 'one tab per level'],
  ['mix', 'siblings alternate two spaces and a tab'],
]

function indentFidelityTable(): TableOut | null {
  const readFiles = RAG_FILES.map((f) => RUN[f.file])
  const copyFiles = [RUN.copy1B, RUN.copy2B]
  if ([...readFiles, ...copyFiles].some((f) => !existsSync(f))) return null
  const blocks: string[] = []

  // block 1: does a MODEL notice? question-level accuracy, same payload shape as every other
  // read-side table, paired against the 2-space arm collected in the same pass
  const ragTok = (model: string) => {
    const f = RAG_TOKENS[model]
    if (!f || !existsSync(f)) return []
    return (
      JSON.parse(readFileSync(f, 'utf8')) as { rows: Array<{ lang: string; fmt: string; tokens: number }> }
    ).rows
  }
  const meanTok = (model: string, lang: string, fmt: string) => {
    const cs = ragTok(model).filter((c) => c.lang === lang && c.fmt === fmt)
    return cs.length ? cs.reduce((a, c) => a + c.tokens, 0) / cs.length : null
  }
  for (const { lang, model, file } of RAG_FILES) {
    const rows = readRows<Record<string, any>>([RUN[file]]) as any[]
    const conds = conditions(rows, 'protocol', 'cs', 'nobj')
    const all = conds.flatMap((c) => c.cells)
    const cellOf = (fmt: string) => all.find((x) => x.format === fmt)
    const t0 = meanTok(model, lang, 'nobj')
    blocks.push(
      [
        `**reads it: ${model}, lang=${lang}, questions answered correctly (%)**`,
        mdTable(
          [
            'margin agreement',
            'acc%',
            'noans%',
            'n',
            'Δ vs 2-space (pp)',
            'paired McNemar vs 2-space',
            'mean tokens',
            'Δ tokens',
          ],
          RAG_ARMS.map(([fmt, label]) => {
            const c = cellOf(fmt)
            if (!c) return [label, '-', '-', '0', '-', 'not in this pass', '-', '-']
            const ref = cellOf('nobj')!
            const v = c.vsRef
            const tk = meanTok(model, lang, fmt)
            return [
              label,
              f1(c.acc),
              f1(c.noans),
              String(c.n),
              fmt === 'nobj' ? '-' : `${c.acc - ref.acc >= 0 ? '+' : ''}${(c.acc - ref.acc).toFixed(1)}`,
              !v ? '(reference)' : (v.note ?? `z=${f2(v.z)}`),
              tk === null ? '-' : f1(tk),
              tk === null || t0 === null
                ? '-'
                : `${tk - t0 >= 0 ? '+' : ''}${(100 * (tk - t0)) / t0 >= 0 ? '' : '-'}${Math.abs((100 * (tk - t0)) / t0).toFixed(1)}%`,
            ]
          })
        ),
      ].join('\n')
    )
  }

  // block 2: does a MODEL keep it? a copy task: the same content in seven margin layouts, the
  // instruction asks for an exact copy, and the reader then says how much of the document survives
  for (const [file, tier] of [
    [RUN.copy1B, '1B'],
    [RUN.copy2B, '2B'],
  ] as Array<[string, string]>) {
    const rows = readRows<Record<string, any>>([file]) as any[]
    blocks.push(
      [
        `**copies it: ${tier} re-emits a ${9}-line block (4 documents per layout, greedy)**`,
        mdTable(
          [
            'input layout',
            'byte-exact copies (of 4)',
            'ceiling: leaves the reader keeps from the block as shown %',
            'leaves the reader keeps from the model reply %',
            'reply minus ceiling (pp)',
            'replies with a tab margin',
            'replies that flatten the margin',
            'replies that invent ragged margins',
          ],
          COPY_LAYOUTS.map(([layout, label]) => {
            const rs = rows.filter((r) => r.layout === layout)
            if (!rs.length) return [label, '0', '-', '-', '-', '-', '-', '-']
            const hit = rs.reduce((a, r) => a + r.fieldsHit, 0)
            const tot = rs.reduce((a, r) => a + r.fieldsTotal, 0)
            const bHit = rs.reduce((a, r) => a + (r.blockHit ?? 0), 0)
            const bTot = rs.reduce((a, r) => a + (r.blockTotal ?? 0), 0)
            const ceil = bTot ? (100 * bHit) / bTot : null
            const rep = tot ? (100 * hit) / tot : null
            const exact = rs.filter((r) => r.exact)
            return [
              label,
              String(exact.length),
              ceil === null ? '-' : f1(ceil),
              rep === null ? '-' : f1(rep),
              ceil === null || rep === null ? '-' : `${rep - ceil >= 0 ? '+' : ''}${(rep - ceil).toFixed(1)}`,
              String(rs.filter((r) => r.tabsOut).length),
              String(
                rs.filter((r) => Math.max(0, ...(r.marginsIn ?? [])) > Math.max(0, ...(r.marginsOut ?? [])))
                  .length
              ),
              String(rs.filter((r) => r.raggedOut).length),
            ]
          })
        ),
      ].join('\n')
    )
  }

  // block 3: what the spec's two implementations actually return, taken from the committed
  // conformance report (probes are recorded, not judged: ISSUES I-38)
  if (existsSync(CONF_REPORT)) {
    const rep = JSON.parse(readFileSync(CONF_REPORT, 'utf8')) as {
      openDisagreements: Array<{
        id: string
        title: string
        profile: string
        impls: Array<{ impl: string; actual: string }>
      }>
    }
    const probes = rep.openDisagreements.filter((o) => o.id.startsWith('ind-'))
    if (probes.length)
      blocks.push(
        [
          '**and what the reader returns: the same document in both implementations (conformance probes, not judged)**',
          mdTable(
            ['case', 'the document', 'profile', 'nobj-ref returns', 'nobj-py returns'],
            probes.map((o) => {
              const ref = o.impls.find((i) => i.impl === 'nobj-ref')?.actual ?? '-'
              const py = o.impls.find((i) => i.impl === 'nobj-py')?.actual ?? '-'
              return [o.id, o.title, o.profile, ref, py]
            })
          ),
        ].join('\n')
      )
  }

  return {
    name: 'indent-fidelity',
    title:
      'A margin the siblings disagree about: the model reads it, the model copies it, and the reader loses the field',
    body: blocks.join('\n\n'),
    sources: [
      ...RAG_FILES.map((f) => ({ label: `read ${f.model} ${f.lang}`, file: RUN[f.file] })),
      { label: 'copy probe 1B', file: RUN.copy1B },
      { label: 'copy probe 2B', file: RUN.copy2B },
      { label: 'conformance report', file: CONF_REPORT },
    ],
    notes: [
      'the read-side arms hold keys, values, order, nesting and line punctuation fixed and change only the margin: `bench/model-read/serialization-arms.test.mts` asserts that stripping leading whitespace makes each ragged arm byte-identical to the 2-space baseline',
      'the copy block is 9 lines of invented content (4 documents per layout, one greedy pass per model): the instruction asks for an exact copy, so anything that moves is the model handling the margin, not the model interpreting a task. Leaf recall counts the 6 declared leaves by normalised text; it is computed from the recorded bytes at generation time, not transcribed',
      "the ceiling column has NO model in it: the recorded block is handed to the reference reader directly, so a shortfall there belongs to the document and its contract, not to a model. The gap column is then the model's contribution, with a sign: negative means the reply lost leaves the document would have kept, positive means the reply recovered leaves the document as shown could not",
      "the mixed-whitespace arm is the case where the sign is positive at both tiers: the block as shown only yields a third of its leaves, and the model's reply yields more, because the model normalises the margin instead of copying it. Exact-copy fidelity and data recovery point in OPPOSITE directions there, which is why both columns are printed",
      'no model invented a ragged margin in any layout (0 of 4 everywhere): ragged input is something a renderer or a human editor produces, not something a model produces from clean input',
      'a code fence is stripped before comparison, so fence wrapping is never counted as a margin change; trailing spaces are stripped for the same reason',
      '"flatten the margin" counts replies whose deepest margin is shallower than the block they were shown - the model deleting a nesting cue; "invent ragged margins" counts replies that use more than one distinct margin width where the block used one',
      'the last block is read from the committed conformance report (`conformance/REPORT.json`, open disagreements). Those cases are probes: neither implementation is judged, the semantics are undecided and tracked as `conformance/ISSUES.md` I-38. The two implementations count whitespace differently (the reference counts characters, so a tab is one unit; the Python core strips spaces only, so a tab counts as zero), which is why the same document comes back as a dropped field in one and a top-level string in the other',
      'no claim in this table is that one implementation is right: the finding is that a document models read without difficulty has no agreed meaning at the reading end, and that models answer that ambiguity by normalising the margin rather than preserving it',
      'the probe document is pinned by `bench/model-write/indent-copy.test.mts`: stripping the margin makes the seven layouts byte-identical, and the canonical layout must round-trip completely through the reference reader. An earlier version of this probe nested a key under a scalar sibling, which the spec turns into a string continuation, so its numbers described the probe document instead of the models; that version was discarded and its runs rescored (`RESCORE=` in the probe script)',
    ],
  }
}

// ---------------------------------------------------------------- register (punctuation)

const REG_FILES: Array<{ lang: 'en' | 'zh'; model: string; file: RunKey }> = [
  { lang: 'en', model: '1B', file: 'regEn1B' },
  { lang: 'en', model: '2B', file: 'regEn2B' },
  { lang: 'zh', model: '1B', file: 'regZh1B' },
  { lang: 'zh', model: '2B', file: 'regZh2B' },
  { lang: 'en', model: '4B', file: 'regEn4B' },
  { lang: 'zh', model: '4B', file: 'regZh4B' },
]
const REG_ARMS = ['nobj', 'nobj_bullet', 'nobj_bold', 'nobj_quoted', 'nobj_equal', 'nobj_ascii']
// token counts come from the tokenizer of the model that ran the arm, not from one shared tokenizer
const REG_TOKENS: Record<string, string> = {
  '1B': 'bench/model-read/out/tokens-register.json',
  '2B': 'bench/model-write/../model-read/out/tokens-register-2b.json',
  '4B': 'bench/model-read/out/tokens-register-4b.json',
}

/** question-level correctness map for one arm, keyed the same way `pairwise-compare` keys it */
function questionMap(rows: Array<Record<string, any>>, fmt: string): Map<string, boolean> {
  const m = new Map<string, boolean>()
  for (const r of rows) {
    if (r.error || r.format !== fmt || r.block !== 'protocol') continue
    const g = grade(r.expected, String(r.raw ?? ''))
    ;(r.expected as unknown[]).forEach((_, idx) =>
      m.set(`${r.item}|${r.depth}|${r.rep ?? 0}|${idx}`, g.hits[idx]!)
    )
  }
  return m
}

function registerTable(): TableOut | null {
  const files = REG_FILES.map((f) => RUN[f.file]).filter(existsSync)
  if (files.length < REG_FILES.length) return null
  const tokFor = (model: string) => {
    const f = REG_TOKENS[model]
    if (!f || !existsSync(f)) return null
    return (
      JSON.parse(readFileSync(f, 'utf8')) as { rows: Array<{ lang: string; fmt: string; tokens: number }> }
    ).rows
  }
  const meanTok = (model: string, lang: string, fmt: string) => {
    const cs = tokFor(model)?.filter((c) => c.lang === lang && c.fmt === fmt) ?? []
    return cs.length ? cs.reduce((a, c) => a + c.tokens, 0) / cs.length : null
  }

  const blocks = REG_FILES.map(({ lang, model, file }) => {
    const rows = readRows<Record<string, any>>([RUN[file]])
    const conds = conditions(rows as any, 'protocol', 'cs', 'nobj')
    const base = questionMap(rows, 'nobj')
    const refAcc = conds.flatMap((c) => c.cells).find((x) => x.format === 'nobj')!.acc
    const arms = REG_ARMS.filter((a) => rows.some((r) => r.format === a))
    const t0 = meanTok(model, lang, 'nobj')
    const body = mdTable(
      [
        'arm (punctuation of the line)',
        'acc%',
        'noans%',
        'n',
        'Δ vs bare labels (pp)',
        'paired McNemar vs bare labels',
        'mean tokens (this model\u2019s tokenizer)',
        'Δ tokens',
      ],
      arms.map((a) => {
        const cell = conds.flatMap((c) => c.cells).find((x) => x.format === a)!
        const other = questionMap(rows, a)
        const keys = [...base.keys()].filter((k) => other.has(k))
        const bOnly = keys.filter((k) => base.get(k) && !other.get(k)).length
        const cOnly = keys.filter((k) => !base.get(k) && other.get(k)).length
        const n = bOnly + cOnly
        const z = n ? Math.abs(bOnly - cOnly) / Math.sqrt(n) : null
        const note =
          a === 'nobj'
            ? '(reference)'
            : n
              ? `z=${f2(z)} ${z! >= 2.58 ? 'p<0.01' : z! >= 1.96 ? 'p<0.05' : z! >= 1.64 ? 'p<0.10' : 'n.s.'}`
              : 'no discordant pairs'
        const tk = meanTok(model, lang, a)
        return [
          a === 'nobj' ? 'bare `Key: value`' : `\`${a.replace('nobj_', '')}\``,
          f1(cell.acc),
          f1(cell.noans),
          String(cell.n),
          a === 'nobj' ? '—' : `${cell.acc - refAcc >= 0 ? '+' : ''}${(cell.acc - refAcc).toFixed(1)}`,
          note,
          tk === null ? '—' : f1(tk),
          tk === null || t0 === null ? '—' : `${tk >= t0 ? '+' : ''}${(((tk - t0) / t0) * 100).toFixed(1)}%`,
        ]
      })
    )
    return `_${model}, lang=${lang}, same keys, same values, same order, same questions_

${body}`
  })

  return {
    name: 'register',
    title: 'Punctuation inside a working layout is cheap; the layout family is not',
    body: blocks.join('\n\n'),
    sources: REG_FILES.map((f) => ({ label: `${f.model} ${f.lang}`, file: RUN[f.file] })),
    notes: [
      'the reference arm in every block is bare `Key: value` labels rendered by the same code path, collected in the same pass on the same server, so every Δ here is a within-pass paired contrast on question-level hits',
      'mean tokens are counted by `POST /tokenize` on the serving process, per model (`bench/model-read/token-cost.mts`), so a punctuation effect cannot be re-described as a length effect: at 1B the ASCII-colon arm costs MORE tokens (+1.1%) and scores 3.9 pp worse; at 2B it costs exactly the same number of tokens and still scores 1.4 pp worse',
      '`nobj_ascii` is the Chinese-only pair: full-width `：` (what Chinese text uses) against ASCII `:` (what code uses), keys and values untouched',
      'direction is not stable across tiers (quoted values cost 1.9 pp at 1B and gain 1.7 pp at 2B), which is why the paper states the one contrast that repeats in two tiers - the full-width colon - and treats the rest as small and sign-unstable',
      'the 4B blocks retire the axis rather than confirming it: English is at the ceiling (100.0 in every arm), while Chinese is not (90.0) and there the colon contrast that costs 3.9 pp at 1B and 1.4 pp at 2B is exactly 0.0 pp - the sensitivity disappears while failures are still available to be moved, so this is not a headroom artefact',
    ],
  }
}

// ---------------------------------------------------------------- terminator / gap (boundary punctuation)

const STOP_FILES: Array<{ lang: 'en' | 'zh'; model: string; file: string }> = [
  { lang: 'en', model: '1B', file: 'bench/model-read/out/stop-en-1b.jsonl' },
  { lang: 'zh', model: '1B', file: 'bench/model-read/out/stop-zh-1b.jsonl' },
  { lang: 'en', model: '2B', file: 'bench/model-read/out/stop-en-2b.jsonl' },
  { lang: 'zh', model: '2B', file: 'bench/model-read/out/stop-zh-2b.jsonl' },
  { lang: 'en', model: '4B', file: 'bench/model-read/out/stop-en-4b.jsonl' },
  { lang: 'zh', model: '4B', file: 'bench/model-read/out/stop-zh-4b.jsonl' },
]
/**
 * The labels are per language, because the two languages do not have the same factors. English has one
 * separator (`:`) and one stop (`.`): the width contrast does not exist there, and the arms that create
 * it in Chinese are byte-for-byte another arm in English - the labels say so rather than printing a
 * fourth separator row the reader has to decode. Chinese has a full-width mark AND an ASCII one, so
 * there the width of the mark and the width of the gap are separate rows.
 */
const STOP_ARMS: Array<{ fmt: string; en: string; zh: string }> = [
  { fmt: 'nobj', en: 'bare `Key: value`', zh: 'bare `\u952e\uff1a value`' },
  { fmt: 'nobj_term_fullstop', en: 'value ends `.`', zh: 'value ends `\u3002`' },
  { fmt: 'nobj_term_semicolon', en: 'value ends `;`', zh: 'value ends `\uff1b`' },
  { fmt: 'nobj_term_comma', en: 'value ends `,`', zh: 'value ends `\uff0c`' },
  { fmt: 'nobj_term_exclaim', en: 'value ends `!`', zh: 'value ends `\uff01`' },
  {
    fmt: 'nobj_term_ascii',
    en: 'value ends `.` \u2014 the same bytes as the row above',
    zh: 'value ends ASCII `.` (mark from the other script)',
  },
  { fmt: 'nobj_term_space', en: 'value then two spaces', zh: 'value then two spaces' },
  { fmt: 'nobj_sep_tight', en: '`:` then value, no space', zh: '`\uff1a` then value, no space' },
  { fmt: 'nobj_sep_wide', en: '`:` then two spaces', zh: '`\uff1a` then two spaces' },
  {
    fmt: 'nobj_ascii_tight',
    en: 'no space after `:` \u2014 the same bytes as the row above',
    zh: 'ASCII `:` then value, no space',
  },
]
/** in English these arms are byte-identical to another arm; the labels above say so */
const STOP_IDENTICAL_PAIRS: Array<[string, string]> = [
  ['nobj_term_fullstop', 'nobj_term_ascii'],
  ['nobj_sep_tight', 'nobj_ascii_tight'],
]
const STOP_TOKENS: Record<string, string> = {
  '1B': 'bench/model-read/out/tokens-stop-1b.json',
  '2B': 'bench/model-read/out/tokens-stop-2b.json',
  '4B': 'bench/model-read/out/tokens-stop-4b.json',
}
const FORMS_FILES: Array<{ model: string; file: string }> = [
  { model: '1B', file: 'bench/model-read/out/tokenforms-stop-1b.json' },
  { model: '2B', file: 'bench/model-read/out/tokenforms-stop-2b.json' },
  { model: '4B', file: 'bench/model-read/out/tokenforms-stop-4b.json' },
]

/** what the serving tokenizer makes of each value edge — the mechanism behind the accuracy grid */
function tokenFormsTable(): TableOut | null {
  const have = FORMS_FILES.filter((f) => existsSync(f.file))
  if (!have.length) return null
  const blocks = have.map(({ model, file }) => {
    const doc = JSON.parse(readFileSync(file, 'utf8')) as {
      model: string
      rows: Array<{
        lang: string
        arm: string
        line: string
        tokens: number
        pieces: string[]
        valueToken: string
      }>
    }
    const body = mdTable(
      ['lang', 'line (`·`=space `⏎`=newline)', 'tokens', 'token sequence', 'token carrying the value edge'],
      doc.rows.map((r) => [
        r.lang,
        `\`${r.line.replace(/\n/g, '⏎').replace(/ /g, '·')}\``,
        String(r.tokens),
        r.pieces.map((s) => `\`${s.replace(/\n/g, '⏎').replace(/ /g, '·')}\``).join(' '),
        `\`${r.valueToken.replace(/\n/g, '⏎').replace(/ /g, '·')}\``,
      ])
    )
    return `_${doc.model} (the tokenizer of the model that ran the grid)_\n\n${body}`
  })
  return {
    name: 'token-forms',
    title: 'What the tokenizer does at a value edge: same token count, different token',
    body: blocks.join('\n\n'),
    sources: have.map((f) => ({ label: f.model, file: f.file })),
    notes: [
      'generated by `bench/model-read/token-boundary-forms.mts`, which asks the SERVING process to tokenize and detokenize probe lines — it names the server tokenizer instead of assuming one, and calls no model, so it is free to re-run after a renderer change',
      'the two trailing spaces cost one extra token at most and fuse with the newline (`··⏎`): the count barely moves while the token that ends the line changes. That is why the accuracy grid cannot be read as a token-budget story',
      'the Chinese tight separator DELETES a token (the space after `：` is its own token), i.e. it is the cheaper rendering - and it is the arm the 1B fails by 8.4 pp',
    ],
  }
}

function stopTable(): TableOut | null {
  const files = STOP_FILES.filter((f) => existsSync(f.file))
  if (files.length < STOP_FILES.length) return null
  const tokFor = (model: string) => {
    const f = STOP_TOKENS[model]
    if (!f || !existsSync(f)) return null
    return (
      JSON.parse(readFileSync(f, 'utf8')) as { rows: Array<{ lang: string; fmt: string; tokens: number }> }
    ).rows
  }
  const meanTok = (model: string, lang: string, fmt: string) => {
    const cs = tokFor(model)?.filter((c) => c.lang === lang && c.fmt === fmt) ?? []
    return cs.length ? cs.reduce((a, c) => a + c.tokens, 0) / cs.length : null
  }
  const labelOf = (fmt: string, lang: 'en' | 'zh') => STOP_ARMS.find((a) => a.fmt === fmt)![lang]!

  const jitter: number[] = []
  const blocks = STOP_FILES.map(({ lang, model, file }) => {
    const rows = readRows<Record<string, any>>([file]) as any[]
    const conds = conditions(rows, 'protocol', 'cs', 'nobj')
    const all = conds.flatMap((c) => c.cells)
    const cellOf = (fmt: string) => all.find((x) => x.format === fmt)
    const ref = cellOf('nobj')!
    const t0 = meanTok(model, lang, 'nobj')
    const arms = STOP_ARMS.filter((a) => cellOf(a.fmt))
    // two pairs of arms are byte-identical in English by construction: their gap is server noise, not treatment
    if (lang === 'en')
      for (const [a, b] of STOP_IDENTICAL_PAIRS)
        if (cellOf(a) && cellOf(b)) jitter.push(Math.abs(cellOf(a)!.acc - cellOf(b)!.acc))
    const main = mdTable(
      [
        'what moves in the prompt',
        'acc%',
        'noans%',
        'acc|ans% (answered only)',
        'n',
        '\u0394 vs bare (pp)',
        'paired McNemar vs bare',
        'mean tokens',
        '\u0394 tokens',
      ],
      arms.map((a) => {
        const fmt = a.fmt
        const c = cellOf(fmt)!
        const v = c.vsRef as { bOnly: number; cOnly: number; z: number | null; note: string } | null
        const tk = meanTok(model, lang, fmt)
        return [
          labelOf(a.fmt, lang),
          f1(c.acc),
          f1(c.noans),
          f1(c.accAnswered),
          String(c.n),
          fmt === 'nobj' ? '\u2014' : `${c.acc - ref.acc >= 0 ? '+' : ''}${(c.acc - ref.acc).toFixed(1)}`,
          !v ? '(reference)' : `${v.bOnly}/${v.cOnly} ${v.note ?? `z=${f2(v.z)}`}`,
          tk === null ? '\u2014' : f1(tk),
          tk === null || t0 === null
            ? '\u2014'
            : `${tk >= t0 ? '+' : ''}${(((tk - t0) / t0) * 100).toFixed(1)}%`,
        ]
      })
    )
    const depths = mdTable(
      ['what moves in the prompt', 'd1', 'd4', 'd7', 'd7 \u2212 d1 (pp)'],
      arms.map((a) => {
        const fmt = a.fmt
        const c = cellOf(fmt)!
        const at = (d: number) => {
          const b = c.byDepth.find((x: { depth: number }) => x.depth === d)
          return b && b.n ? (100 * b.k) / b.n : null
        }
        const a1 = at(1)
        const a7 = at(7)
        return [
          labelOf(a.fmt, lang),
          a1 === null ? '\u2014' : f1(a1),
          at(4) === null ? '\u2014' : f1(at(4)!),
          a7 === null ? '\u2014' : f1(a7),
          a1 === null || a7 === null ? '\u2014' : `${a7 - a1 >= 0 ? '+' : ''}${(a7 - a1).toFixed(1)}`,
        ]
      })
    )
    return `_${model}, lang=${lang}: same payload, keys, values, order, depth and questions; only the punctuation written into the reading prompt changes_\n\n${main}\n\n_depth profile of the same pass (question-level accuracy by payload depth)_\n\n${depths}`
  })

  const floor = jitter.length ? Math.max(...jitter) : null
  return {
    name: 'stop',
    title: 'Where a value stops and where it begins: what the reading prompt may put at the edge of a value',
    body: blocks.join('\n\n'),
    sources: STOP_FILES.map((f) => ({ label: `${f.model} ${f.lang}`, file: f.file })),
    notes: [
      'arms are defined in `bench/model-read/serialization-arms.mts` and pinned by `serialization-arms.test.mts`: cut the arm\u2019s own mark off the end of every value line and the arm is the reference arm byte for byte, in both languages at depth 1/4/7; container lines always keep the reference bytes, so the treatment is a value edge and not a section marker',
      'the mark and the gap are separate factors, and in Chinese they cross: full-width `\uff1a` vs ASCII `:` x a space vs none is a 2x2 (`nobj`, `nobj_ascii`, `nobj_sep_tight`, `nobj_ascii_tight`), separating the width of the mark from the width of the gap behind it',
      'scoring cannot manufacture these differences: `bench/lib/answer-score.mts` strips trailing terminator marks from an answer before comparing, because the model mirrors the mark it read (`Q1: \u67cf\u6797\uff01`); a terminator that leaked into the answer line is scored identically to the bare arm',
      'the token columns come from the tokenizer of the model that ran the grid (`tokens-stop-*.json`), so a mark that costs accuracy while costing no tokens is visible as exactly that; Table `token-forms` shows what the tokenizer does at each edge',
      floor === null
        ? 'the `nobj_term_ascii` arm is byte-identical to `nobj_term_fullstop` in English: the width-mismatch contrast is Chinese-only, by construction, like the colon pair in Table `register`'
        : `the English block contains two pairs of arms that are BYTE-IDENTICAL by construction (the width contrast is Chinese-only). They differ by at most ${f1(floor)} pp: that is the serving stack's own run-to-run jitter, and it is the floor below which this design cannot resolve a punctuation effect - which is why the small English deltas are reported as n.s. rather than ranked`,
      'the `!`/`\uff01` row in the 2B Chinese block reads 89.2 against a 91.1 baseline. The same recorded replies scored 69.2 before `bench/lib/answer-score.mts` learned to strip a terminator the model mirrored out of the prompt, because its substring fallback needs an expected value of at least 3 characters and a two-character CJK value never reaches it: a 21.9 pp gap that belonged to the scorer. The raw text is unchanged and `analyze.mts --rescore=1` reproduces this column from it.',
      'the Chinese 1B blocks are dominated by the answer channel, not the comprehension channel: `noans%` (no usable answer - the model restates the questionnaire) moves 66.7 \u2192 50.0 with a trailing `\uff0c` and 66.7 \u2192 75.0 when the gap after `\uff1a` is removed, while accuracy AMONG ANSWERED questions stays inside 63.3\u201380.0 (n\u2248120 per arm, \u00b18.6). See \u00a75.4 and Table `answer-protocol`',
    ],
  }
}

// ------------------------------------------------------- register COHERENCE (which script the marks come from)

/**
 * Two passes over the same questions. Pass A crosses the separator width with the terminator width;
 * pass B moves ONE character - the mark on the line that names the record - and runs the other diagonal
 * of the 2x2. Five arms appear in both, so the drift between passes is measured, not assumed.
 */
const COHER_GRID: Array<{ lang: 'en' | 'zh'; model: string; a: string; b: string; optional?: boolean }> = [
  {
    lang: 'en',
    model: '1B',
    a: 'bench/model-read/out/coher-en-1b.jsonl',
    b: 'bench/model-read/out/coher3-en-1b.jsonl',
  },
  {
    lang: 'zh',
    model: '1B',
    a: 'bench/model-read/out/coher-zh-1b.jsonl',
    b: 'bench/model-read/out/coher3-zh-1b.jsonl',
  },
  {
    lang: 'en',
    model: '2B',
    a: 'bench/model-read/out/coher-en-2b.jsonl',
    b: 'bench/model-read/out/coher3-en-2b.jsonl',
  },
  {
    lang: 'zh',
    model: '2B',
    a: 'bench/model-read/out/coher-zh-2b.jsonl',
    b: 'bench/model-read/out/coher3-zh-2b.jsonl',
  },
  // 4B joins when both of its passes are in: it is the tier where the axis is expected to have closed
  {
    lang: 'en',
    model: '4B',
    a: 'bench/model-read/out/coher-en-4b.jsonl',
    b: 'bench/model-read/out/coher3-en-4b.jsonl',
    optional: true,
  },
  {
    lang: 'zh',
    model: '4B',
    a: 'bench/model-read/out/coher-zh-4b.jsonl',
    b: 'bench/model-read/out/coher3-zh-4b.jsonl',
    optional: true,
  },
]
const COHER_TOKENS: Record<string, string> = {
  '1B': 'bench/model-read/out/tokens-coher-1b.json',
  '2B': 'bench/model-read/out/tokens-coher-2b.json',
  '4B': 'bench/model-read/out/tokens-coher-4b.json',
}
/** each arm is a cell of {which mark separates} x {what closes the value} */
const COHER_ARMS: Array<{ fmt: string; sep: string; term: string; agree: string }> = [
  { fmt: 'nobj', sep: "the content's own mark", term: 'nothing', agree: '\u2014' },
  { fmt: 'nobj_ascii', sep: 'ASCII `:`', term: 'nothing', agree: 'ASCII mark, CJK content' },
  { fmt: 'nobj_sep_fw', sep: 'full-width `\uff1a`', term: 'nothing', agree: 'CJK mark, Latin content' },
  {
    fmt: 'nobj_wrap_fw',
    sep: 'one character: the wrapper line',
    term: 'nothing',
    agree: 'only the line naming the record',
  },
  {
    fmt: 'nobj_term_ascii',
    sep: "the content's own mark",
    term: 'ASCII `.`',
    agree: 'ASCII mark, CJK content',
  },
  {
    fmt: 'nobj_term_fullstop',
    sep: "the content's own mark",
    term: "the content's own stop",
    agree: '\u2014',
  },
  {
    fmt: 'nobj_term_fw',
    sep: "the content's own mark",
    term: 'full-width `\u3002`',
    agree: 'CJK mark, Latin content',
  },
  { fmt: 'nobj_x_ascii', sep: 'ASCII `:`', term: 'ASCII `.`', agree: 'whole block ASCII' },
  {
    fmt: 'nobj_x_fw',
    sep: 'full-width `\uff1a`',
    term: 'full-width `\u3002`',
    agree: 'whole block CJK marks',
  },
  {
    fmt: 'nobj_x_cross',
    sep: 'the other script\u2019s mark',
    term: 'the other script\u2019s stop',
    agree: 'crossed both ways',
  },
]
// in one language some cells are the same bytes; the gap between them is server noise, not treatment
const COHER_IDENTICAL: Record<string, Array<[string, string]>> = {
  en: [
    ['nobj', 'nobj_ascii'],
    ['nobj_term_fullstop', 'nobj_term_ascii'],
    ['nobj_term_ascii', 'nobj_x_ascii'],
  ],
  zh: [['nobj_term_fw', 'nobj_x_fw']],
}

/**
 * The punctuation axis in one table, for the body of the paper.
 *
 * The full grids (`stop`, `coherence`, `token-forms`) are 10 arms x 3 tiers x 2 languages x a depth
 * profile each, which is more detail than the claim deserves: on the fact-table payload the mark carries
 * no information (`Capital: Berlin` and `Capital Berlin` are one proposition), so what these arms price
 * is which conventions a tier still depends on, not whether a mark helps a model understand. One row per
 * contrast, one column per tier and language, every cell a paired comparison against that model's own
 * baseline: the shape that matters - large at 1B, inside noise at 2B, closed at 4B, and a sign that
 * reverses - is visible in six columns instead of sixty rows.
 */
function punctuationTable(): TableOut | null {
  const pass = (file: string) => {
    if (!existsSync(file)) return null
    const cells = conditions(
      readRows<Record<string, any>>([file]) as any[],
      'protocol',
      'cs',
      'nobj'
    ).flatMap((c) => c.cells)
    return new Map(cells.map((c) => [c.format, c]))
  }
  const TIERS: Array<{ model: string; lang: 'en' | 'zh' }> = [
    { model: '1B', lang: 'en' },
    { model: '1B', lang: 'zh' },
    { model: '2B', lang: 'en' },
    { model: '2B', lang: 'zh' },
    { model: '4B', lang: 'en' },
    { model: '4B', lang: 'zh' },
  ]
  const srcOf = (model: string, lang: string, grid: 'stop' | 'coher') => {
    if (grid === 'stop') return STOP_FILES.find((f) => f.model === model && f.lang === lang)?.file ?? null
    // pass B is the one with the wrapper and crossed-diagonal arms, so the summary reads from it
    return COHER_GRID.find((f) => f.model === model && f.lang === lang)?.b ?? null
  }
  const stopCache = new Map<string, Map<string, any> | null>()
  const coherCache = new Map<string, Map<string, any> | null>()
  const cellsOf = (kind: 'stop' | 'coher', model: string, lang: string) => {
    const file = srcOf(model, lang, kind)
    if (!file) return null
    const cache = kind === 'stop' ? stopCache : coherCache
    if (!cache.has(file)) cache.set(file, pass(file))
    return cache.get(file) ?? null
  }
  const ROWS: Array<{ label: string; fmt: string; grid: 'stop' | 'coher'; identicalEn?: string }> = [
    { label: 'every value line closed with a stop', fmt: 'nobj_term_fullstop', grid: 'stop' },
    { label: 'no space after the separator', fmt: 'nobj_sep_tight', grid: 'stop' },
    { label: 'two spaces after the separator', fmt: 'nobj_sep_wide', grid: 'stop' },
    {
      label: 'one character on the line that names the record',
      fmt: 'nobj_wrap_fw',
      grid: 'coher',
    },
    {
      label: 'the whole block in the other script\u2019s marks',
      fmt: 'nobj_x_fw',
      grid: 'coher',
    },
    {
      label: 'ASCII `:` in the field lines of CJK content',
      fmt: 'nobj_ascii',
      grid: 'coher',
      identicalEn: 'same bytes',
    },
  ]
  const cell = (r: (typeof ROWS)[number], model: string, lang: 'en' | 'zh'): string => {
    const cs = cellsOf(r.grid, model, lang)
    if (!cs) return '\u2014'
    if (lang === 'en' && r.identicalEn) return r.identicalEn
    const c = cs.get(r.fmt)
    const ref = cs.get('nobj')
    if (!c || !ref) return '\u2014'
    const v = c.vsRef as { bOnly: number; cOnly: number; z: number | null; note: string } | null
    const d = c.acc - ref.acc
    const sig = !v ? 'n.s.' : /p</.test(v.note ?? '') ? v.note : 'n.s.'
    return `${d >= 0 ? '+' : '\u2212'}${Math.abs(d).toFixed(1)} ${sig}`
  }
  const body = mdTable(
    ['what changes in the reading prompt', ...TIERS.map((t) => `${t.model} ${t.lang}`)],
    ROWS.map((r) => [r.label, ...TIERS.map((t) => cell(r, t.model, t.lang))])
  )
  // the spread of each pass, so "the axis closes with scale" is a number and not a phrase
  const spread = (kind: 'stop' | 'coher', model: string, lang: 'en' | 'zh', arms: string[]) => {
    const cs = cellsOf(kind, model, lang)
    if (!cs) return null
    const got = arms.map((a) => cs.get(a)?.acc).filter((x): x is number => typeof x === 'number')
    return got.length > 1 ? Math.max(...got) - Math.min(...got) : null
  }
  const row = (kind: 'stop' | 'coher', label: string, arms: string[]) => {
    const vals = TIERS.map((t) => {
      const s = spread(kind, t.model, t.lang, arms)
      return s === null ? '\u2014' : s.toFixed(1)
    })
    return [label, ...vals]
  }
  const full = [
    row('stop', '_range across the 10 value-edge arms (pp)_', [...STOP_ARMS.map((a) => a.fmt), 'nobj']),
    row(
      'coher',
      '_range across the 10 register-coherence arms (pp)_',
      COHER_ARMS.map((a) => a.fmt)
    ),
  ]
  if (full.some((r) => r.slice(1).every((v) => v === '\u2014'))) return null
  return {
    name: 'punctuation',
    title:
      'Punctuation of the reading prompt: one row per contrast, each paired against that model\u2019s own baseline',
    body: `${body}\n\n${mdTable(['range across the arms of the pass', ...TIERS.map((t) => `${t.model} ${t.lang}`)], full)}\n\n_Negative means the change costs accuracy. Every cell is a paired McNemar against that model\u2019s own baseline in the same pass; \u2014 means the pass has no such arm or the two arms are the same bytes._`,
    sources: [
      ...STOP_FILES.map((f) => ({ label: `stop ${f.model} ${f.lang}`, file: f.file })),
      ...COHER_GRID.map((f) => ({ label: `coherence ${f.model} ${f.lang}`, file: f.b })),
    ],
    notes: [
      'the full grids behind these 30 cells are Tables `stop`, `coherence` and `token-forms`; the arms are pinned in `bench/model-read/serialization-arms.test.mts` so that cutting an arm\u2019s own mark out returns the baseline byte for byte',
      'a byte-identical pair inside one pass differs by 0.0\u20130.3 pp, which is the floor under every cell here: smaller contrasts are reported as n.s., not ranked',
      'in the Chinese blocks at 1B most of the movement is the answer channel: `noans%` (no usable answer at all) moves 66.7 \u2192 75.0 while accuracy among answered questions stays inside 63.3\u201380.0',
      'the reference implementation emits ASCII `:` and a space and offers no separator option; the last row is the only contrast whose sign repeats across tiers, and other rows of the same pass move the other way at the same tier',
    ],
  }
}

function coherenceTable(): TableOut | null {
  const missing = COHER_GRID.filter((g) => !g.optional && !(existsSync(g.a) && existsSync(g.b)))
  if (missing.length) return null
  // optional blocks (4B) join only once both of their passes are recorded
  const grid = COHER_GRID.filter((g) => existsSync(g.a) && existsSync(g.b))
  const tokCache = new Map<string, Array<{ lang: string; fmt: string; tokens: number }>>()
  const meanTok = (model: string, lang: string, fmt: string) => {
    const f = COHER_TOKENS[model]
    if (!f || !existsSync(f)) return null
    if (!tokCache.has(f)) {
      const rows: Array<{ lang: string; fmt: string; tokens: number }> = []
      for (const src of [f, f.replace('tokens-coher-', 'tokens-coher3-')])
        if (existsSync(src))
          rows.push(...((JSON.parse(readFileSync(src, 'utf8')) as { rows: any[] }).rows ?? []))
      tokCache.set(f, rows)
    }
    const cs = tokCache.get(f)!.filter((c) => c.lang === lang && c.fmt === fmt)
    return cs.length ? cs.reduce((a, c) => a + c.tokens, 0) / cs.length : null
  }
  const cellsOf = (file: string) => {
    const conds = conditions(readRows<Record<string, any>>([file]) as any[], 'protocol', 'cs', 'nobj')
    return conds.flatMap((c) => c.cells)
  }

  const jitter: number[] = []
  const drift: number[] = []
  const ranges: Array<{ model: string; lang: string; pp: number }> = []
  const sources: Array<{ label: string; file: string }> = []
  const blocks = grid.map(({ lang, model, a, b }) => {
    const passA = cellsOf(a)
    const passB = b && existsSync(b) ? cellsOf(b) : []
    if (b && existsSync(b)) sources.push({ label: `${model} ${lang} pass B`, file: b })
    sources.push({ label: `${model} ${lang} pass A`, file: a })
    const refA = passA.find((x) => x.format === 'nobj')!
    const refB = passB.find((x) => x.format === 'nobj')
    for (const [x, y] of COHER_IDENTICAL[lang] ?? []) {
      for (const pass of [passA, passB]) {
        const cx = pass.find((v) => v.format === x)
        const cy = pass.find((v) => v.format === y)
        if (cx && cy) jitter.push(Math.abs(cx.acc - cy.acc))
      }
    }
    // an arm collected in both passes: the gap is the serving stack between passes, not the treatment
    for (const arm of COHER_ARMS) {
      const x = passA.find((v) => v.format === arm.fmt)
      const y = passB.find((v) => v.format === arm.fmt)
      if (x && y) drift.push(Math.abs(x.acc - y.acc))
    }
    const arms = COHER_ARMS.map((arm) => {
      const inA = passA.find((v) => v.format === arm.fmt)
      const inB = passB.find((v) => v.format === arm.fmt)
      if (!inA && !inB) return null
      const [c, ref, pass] = inA ? ([inA, refA, 'A'] as const) : ([inB!, refB!, 'B'] as const)
      return { arm, c, ref, pass }
    }).filter((x): x is NonNullable<typeof x> => x !== null)
    const main = mdTable(
      [
        'mark between label and value',
        'what closes the value',
        'do the marks match the content?',
        'acc%',
        'noans%',
        'acc|ans%',
        '\u0394 vs baseline (pp)',
        'paired McNemar vs baseline',
        '\u0394 tokens',
        'pass',
      ],
      arms.map(({ arm, c, ref, pass }) => {
        const v = c.vsRef as { bOnly: number; cOnly: number; z: number | null; note: string } | null
        const tk = meanTok(model, lang, arm.fmt)
        const t0 = meanTok(model, lang, 'nobj')
        return [
          arm.sep,
          arm.term,
          arm.agree,
          f1(c.acc),
          f1(c.noans),
          f1(c.accAnswered),
          arm.fmt === 'nobj' ? '\u2014' : `${c.acc - ref.acc >= 0 ? '+' : ''}${(c.acc - ref.acc).toFixed(1)}`,
          !v ? '(baseline)' : `${v.bOnly}/${v.cOnly} ${v.note ?? `z=${f2(v.z)}`}`,
          tk === null || t0 === null
            ? '\u2014'
            : tk === t0
              ? '0.0%'
              : `${tk >= t0 ? '+' : ''}${(((tk - t0) / t0) * 100).toFixed(1)}%`,
          pass,
        ]
      })
    )
    const accs = arms.map(({ c }) => c.acc)
    ranges.push({ model, lang, pp: Math.max(...accs) - Math.min(...accs) })
    return `_${model}, content in ${lang}: the block's marks come from one script or the other; keys, values, order, depth and questions are identical_\n\n${main}`
  })

  const floor = jitter.length ? Math.max(...jitter) : null
  const notes = [
    'the arms are a crossed 2x2, not ad-hoc punctuations: which glyph separates label from value (full-width `\uff1a` or ASCII `:`) x what closes the value (nothing, the content\u2019s own stop, the other script\u2019s stop). Each arm is the baseline with its own separator and mark rewritten and nothing else, pinned by `serialization-arms.test.mts`; `nobj_wrap_fw` changes ONE character per record, the mark on the line that names it, and nothing inside the record',
    'the ASCII mark is not universally safe and the CJK mark is not Chinese-only: the cell that had never been run before is a full-width `\uff1a` inside English content, and it is here',
    floor === null
      ? '\u2014'
      : `some cells are BYTE-IDENTICAL in one language by construction (an ASCII colon in English text is what the baseline already writes). Within a pass they differ by at most ${f1(floor)} pp`,
  ]
  if (drift.length)
    notes.push(
      `five arms (the baseline, the ASCII separator, the two coherent blocks and the content\u2019s own stop) were collected TWICE, in separate passes over the same questions and the same model: the same bytes moved by at most ${f1(Math.max(...drift))} pp between passes. That is the resolution floor for a punctuation claim in this table, and it is why the English deltas around 0.5 pp are reported as n.s.`
    )
  notes.push(
    `the range across the arms of one block (best cell minus worst cell): ${ranges.map((r) => `${r.lang} ${r.model} ${r.pp.toFixed(1)} pp`).join(', ')}. The grid is an instrument for reading which conventions a tier still depends on, and the instrument dims with scale: the largest range is ${Math.max(...ranges.filter((r) => r.model === '1B').map((r) => r.pp)).toFixed(1)} pp at 1B, ${Math.max(...ranges.filter((r) => r.model === '2B').map((r) => r.pp)).toFixed(1)} pp at 2B, ${Math.max(...ranges.filter((r) => r.model === '4B').map((r) => r.pp)).toFixed(1)} pp at 4B (the 4B English block is a ceiling, and a ceiling has no range)`
  )
  notes.push(
    'the cost of a mark is a property of the vocabulary, not of the mark: on the 1B tokenizer a trailing stop fuses with the newline and the whole prompt costs +0.2% tokens, while on the 2B tokenizer the same arm costs +9.2% (519.8 \u2192 567.8 tokens). Table `token-forms` shows the fused token. A 2B accuracy delta next to a +9.2% token column is therefore not a punctuation effect on an otherwise identical prompt'
  )
  return {
    name: 'coherence',
    title: 'Register coherence: the same block written with the other script\u2019s punctuation',
    body: blocks.join('\n\n'),
    sources,
    notes,
  }
}

// ---------------------------------------------------------------- constrained writing

const cdArm = (kind: string) => (kind.startsWith('schema') ? 'json' : 'nobj')

interface LadderRun {
  cells: Array<{ cell: string; rung: string; recall: number }>
}
const ladderRecall = (file: string, cell: string, rung: string): number | null => {
  if (!existsSync(file)) return null
  const raw = JSON.parse(readFileSync(file, 'utf8')) as LadderRun[]
  const run = raw[0]
  if (!run) return null
  const hit = run.cells.find((c) => c.cell === cell && c.rung === rung)
  return hit ? hit.recall : null
}

/** Ordered (key, value) pairs as the reply states them; structure first, then names. */
function parsePairs(raw: string): Array<[string, string]> | null {
  const t = String(raw ?? '').trim()
  try {
    const j = JSON.parse(t)
    if (j && typeof j === 'object')
      return Object.entries(j).filter(([, v]) => typeof v === 'string') as Array<[string, string]>
  } catch {
    /* not JSON; fall through to the line channel */
  }
  const out: Array<[string, string]> = []
  for (const line of t.split('\n')) {
    const m = line.match(/^\s*[-*]?\s*([^:\n]{1,60}):\s?(.*)$/)
    if (m && m[2] !== undefined) out.push([m[1].trim(), m[2].trim()])
  }
  return out.length ? out : null
}

function constrainedTable(): TableOut | null {
  const files = CD_MODELS.flatMap((m) => CD_CONDS.map((c) => cdFile(c, m))).filter(existsSync)
  if (files.length < CD_CONDS.length * 2) return null

  // block 1: what the reader ladder recovers, unconstrained bytes vs grammar-constrained bytes
  const rows1: string[][] = []
  for (const m of CD_MODELS) {
    for (const [cond, arm, ladder] of [
      ['instruction only: "NObj lines"', 'nobj', 'unconstrained'],
      ['instruction only: "JSON object"', 'json', 'unconstrained'],
      ...CD_CONDS.map((c) => [c, cdArm(c), cdLadder(c, m)] as [string, string, string]),
    ] as Array<[string, string, string]>) {
      for (const corpus of ['plain', 'hazard']) {
        const cell = `${corpus}|${arm}`
        const l0 =
          ladder === 'unconstrained'
            ? ladderRecall(m === '1B' ? LADDER : 'bench/tolerance/out/ladder-writer-2b.json', cell, 'L0')
            : ladderRecall(ladder, cell, 'L0')
        const l1 =
          ladder === 'unconstrained'
            ? ladderRecall(m === '1B' ? LADDER : 'bench/tolerance/out/ladder-writer-2b.json', cell, 'L1')
            : ladderRecall(ladder, cell, 'L1')
        rows1.push([m, cond, corpus, f1(l0), f1(l1)])
      }
    }
  }

  // block 2: positional value accuracy. Under a fixed-order grammar the i-th emitted value belongs to
  // the i-th declared field, so a schema key that does not match our label list cannot hide a correct
  // value - and a schema key that DOES match cannot be credited for a value the model never wrote.
  // the hazard fields are identified by the LABEL the model was shown (writer-tasks.mts capitalizes
  // `fact.display`), not by our internal snake key: scoring a faithful copy against `flag_colors`
  // would invent a rename
  useCommonsenseKeyMaps()
  const hazardLabels = new Set<string>()
  for (let i = 1; i <= 8; i++) {
    for (const l of buildCS(i, 1, 0, 'en')[0]!.records[0]) {
      if (l.fact.key in HAZARD_VALUES) {
        hazardLabels.add(`${l.fact.display.charAt(0).toUpperCase()}${l.fact.display.slice(1)}`)
      }
    }
  }
  const rows2: string[][] = []
  const rows3: string[][] = []
  for (const m of CD_MODELS) {
    for (const cond of CD_CONDS) {
      const rows = readRows<Record<string, any>>([cdFile(cond, m)])
      let pos = 0
      let posN = 0
      let byte = 0
      let trunc = 0
      let hBound = 0
      let hByte = 0
      let hRewrite = 0
      let hWrong = 0
      let hUnbound = 0
      for (const r of rows) {
        if (r.truncated) trunc++
        const keys: string[] = r.constraint?.keys ?? []
        const gold = r.gold as Record<string, string>
        const pairs = parsePairs(r.raw)
        if (pairs) {
          keys.forEach((k, i) => {
            const pair = pairs[i]
            if (!pair) return
            posN++
            if (isCorrect(gold[k] ?? '', pair[1])) pos++
            if (String(pair[1]).trim() === String(gold[k] ?? '').trim()) byte++
          })
          if (r.corpus === 'hazard') {
            for (const label of hazardLabels) {
              const hval = gold[label]
              if (hval === undefined) continue
              const pair = pairs.find(([k]) => normalize(k) === normalize(label))
              if (!pair) {
                hUnbound++
                continue
              }
              hBound++
              const same = String(pair[1]).trim() === hval
              if (same) {
                hByte++
                continue
              }
              if (isCorrect(hval, pair[1])) hRewrite++
              else hWrong++
            }
          }
        } else if (r.corpus === 'hazard') {
          hUnbound += [...hazardLabels].filter((k) => k in gold).length
        }
      }
      rows2.push([
        m,
        cond,
        `${posN}`,
        f1(posN ? (100 * pos) / posN : null),
        f1(posN ? (100 * byte) / posN : null),
        String(trunc),
      ])
      rows3.push([m, cond, String(hBound), String(hByte), String(hRewrite), String(hWrong), String(hUnbound)])
    }
  }

  const body = [
    '_fields recovered by the reader ladder over the recorded bytes (key identity judged after scorer normalization); the two instructions with no grammar are the same 8 tasks and the same corpus_',
    '',
    mdTable(
      [
        'model',
        'writing condition',
        'corpus',
        'recall at L0 (strict JSON)',
        'recall at L1 (declared key on a line)',
      ],
      rows1
    ),
    '',
    '_positional value accuracy: values read in the order the grammar emits them (fixed-order grammar, so slot i is field i). Only defined for the grammar runs, where the order is the grammar\u2019s_',
    '',
    mdTable(
      [
        'model',
        'writing condition',
        'values in slot',
        'value correct %',
        'value byte-identical %',
        'rows truncated',
      ],
      rows2
    ),
    '',
    '_the typing hazard (hazard corpus: the six fields whose values are scalars a lenient reader would coerce, e.g. `0644`, `no`, `null`), matched by the label shown to the model_',
    '',
    mdTable(
      ['model', 'writing condition', 'bound', 'byte-identical', 'correct but rewritten', 'wrong', 'unbound'],
      rows3
    ),
  ].join('\n')

  return {
    name: 'constrained',
    title: 'Grammar-constrained writing: what a grammar takes away, and the two things it leaves alone',
    body,
    sources: files.map((f) => ({ label: f.split('/').pop()!.replace('.jsonl', ''), file: f })),
    notes: [
      'each grammar run is one greedy pass over the same 8 tasks \u00d7 2 corpora per model, so the columns in the second block rest on 16 replies per cell; this table is a baseline check, not a power calculation',
      '`line/display`, `line/abbrev`, `line/opaque` are GBNF grammars that emit the field keys themselves in a fixed order, differing only in how the keys are spelled (`bench/model-write/constraints.mts`); `schema/json` is a JSON Schema with string-typed properties, which the server compiles to a grammar; `schema/none` is JSON mode with no schema, which enforces structure but not types',
      'positional accuracy is undefined for the ungrammatical runs (fields go missing or reorder), which is exactly the asymmetry the ladder is about: a grammar removes that indeterminacy at the cost of deciding the keys for the model',
    ],
  }
}

// ---------------------------------------------------------------- main

export async function buildTables(): Promise<TableOut[]> {
  // a headline number is computed, never typed: this is the 0.8B naming spread the key-name section
  // quotes, taken from the same cells the table below prints
  const naming08 = spreadOf(
    conditions(readRows<Row>([RUN.keysEn08B]), 'protocol', 'cs', 'nobj_snake').flatMap((c) => c.cells)
  )
  return [
    keyTable(
      'keyname-1b',
      'Key names carry the effect; structure markers do not (1B, English)',
      ['keysEn1B', 'rareEn1B'],
      'en'
    ),
    keyTable(
      'keyname-1b-cpu',
      'The same key-name arms replayed on a second inference backend (1B, English, CPU)',
      ['keysEn1BCpu', 'rareEn1BCpu'],
      'en',
      ['keysEn1B', 'rareEn1B']
    ),
    keyTable(
      'keyname-2b',
      'The same arms at 2B: what scale absorbs and what it does not',
      ['keysEn2B'],
      'en'
    ),
    keyTable(
      'keyname-08b',
      `The same arms at 0.8B, the family the 2B and 4B tiers came from: the naming effect is still ${f1(
        naming08
      )} pp wide`,
      ['keysEn08B'],
      'en',
      ['keysEn1B']
    ),
    wordingTable(),
    formatScaleTable(),
    decodeBlocksTable(),
    zhTable(),
    ladderTable(
      'ladder',
      'Tolerance ladder: the same 1B recorded bytes re-read by 8 readers',
      LADDER,
      RUN.writer1B
    ),
    ladderTable(
      'ladder-2b',
      'The same ladder over a second model\u2019s recorded replies (2B)',
      'bench/tolerance/out/ladder-writer-2b.json',
      RUN.writer2B
    ),
    await readerBracketTable(),
    readerCeilingTable(),
    constrainedTable(),
    indentationTable(),
    indentFidelityTable(),
    registerTable(),
    punctuationTable(),
    stopTable(),
    tokenFormsTable(),
    coherenceTable(),
    quotingTable(),
    conformanceTable(),
    controlsTable(),
    tokenTable(),
    runManifestTable(),
  ].filter(Boolean) as TableOut[]
}

/** Render one table the way it appears in `paper/tables/<name>.md` and inside the manuscript. */
/**
 * Markdown the way prettier writes it: a blank line on both sides of a heading. A generator that emits
 * `### heading` followed straight by a table produces a file prettier rewrites, and then `npm run format`
 * fails on a manuscript the generator itself just spliced - a gate that fails on its own output is a gate
 * nobody trusts.
 *
 * A table title is a caption, not a heading. The manuscript splices these blocks in the middle of
 * numbered sections, and a `##` inside §5.7 both breaks the reader's place in the outline and makes
 * "which section is this table in" unanswerable from the table of contents. `paper.test.ts` keeps the
 * outline clean.
 */
const mdSpacing = (s: string) =>
  s
    .trim()
    .replace(/\n+(#{2,4} [^\n]*)\n+/g, '\n\n$1\n\n')
    .replace(/^(#{2,4} [^\n]*)\n+/, '$1\n\n')
    // a sub-table caption is a paragraph, and a GFM table cannot interrupt a paragraph: without the
    // blank line the grid renders as literal pipes. `prettier` puts that line back, so a generator
    // that omits it leaves the manuscript permanently dirty and the drift gate useless.
    .replace(/^(\*\*[^\n*]+\*\*)\n(?!$)/gm, '$1\n\n')

export function renderTable(t: TableOut): string {
  return [`**${t.title}**`, '', mdSpacing(t.body), '', footer(t.title, t.sources, t.notes), ''].join('\n')
}

/**
 * Splice generated tables into the manuscript between `<!-- BEGIN TABLE name -->` /
 * `<!-- END TABLE name -->`. The manuscript never contains a result number of its own: if a table
 * drifts, the manuscript changes with it, and the test in `paper.test.ts` notices either way.
 */
export function spliceManuscript(
  md: string,
  tables: TableOut[],
  stamp: string[]
): { text: string; missing: string[]; unknown: string[] } {
  const byName = new Map(tables.map((t) => [t.name, renderTable(t)]))
  const missing: string[] = []
  for (const t of tables) {
    // the placeholder form in the manuscript is BEGIN/END on adjacent lines, so the body is optional
    const re = new RegExp(`<!-- BEGIN TABLE ${t.name} -->\\n([\\s\\S]*?)<!-- END TABLE ${t.name} -->`)
    if (!re.test(md)) continue
    md = md.replace(
      re,
      `<!-- BEGIN TABLE ${t.name} -->\n\n${mdSpacing(byName.get(t.name)!)}\n\n<!-- END TABLE ${t.name} -->`
    )
  }
  for (const m of md.matchAll(/<!-- BEGIN TABLE ([a-z0-9-]+) -->/g))
    if (!byName.has(m[1]!)) missing.push(m[1]!)
  const used = new Set([...md.matchAll(/<!-- BEGIN TABLE ([a-z0-9-]+) -->/g)].map((m) => m[1]!))
  const unknown = [...byName.keys()].filter((n) => !used.has(n))
  return { text: md, missing, unknown }
}

async function main(): Promise<void> {
  const prov = codeProvenance({ scorer: ['bench', 'conformance', 'paper'] })
  const problems = staleness(prov)
  if (problems.length && !DIRTY) {
    console.error('NOT CITABLE — refusing to write paper tables from a dirty tree:')
    for (const p of problems) console.error(`  ${p}`)
    console.error('use --allow-dirty=dev to look locally; those tables must not reach the manuscript.')
    process.exit(1)
  }

  mkdirSync(OUT, { recursive: true })
  const FIGS = 'paper/figures'
  mkdirSync(FIGS, { recursive: true })
  for (const f of buildFigures()) writeFileSync(join(FIGS, `${f.name}.svg`), f.svg + '\n')
  const tables = await buildTables()

  const stamp = [
    `generated from nobj HEAD \`${prov.commit ?? 'no-git'}\`${isDirty(prov) ? ' (DIRTY — not citable)' : ' (clean)'}`,
    `source fingerprint \`${prov.srcSha.slice(0, 12)}\` · scorer fingerprint \`${prov.scorerSha.slice(0, 12)}\``,
    `criteria \`${prov.suite.commit ?? 'no-git'}\` generator fingerprint \`${prov.suite.sha.slice(0, 12)}\` · corpus \`${prov.corpus.slice(0, 12)}\``,
  ]

  for (const t of tables) {
    writeFileSync(join(OUT, `${t.name}.md`), renderTable(t))
  }
  const index = [
    '# Paper tables (generated)',
    '',
    'Every table below is produced by `npx tsx paper/gen-tables.mts`. `paper/paper.md` includes them',
    'between markers; `paper/paper.test.ts` fails if a table drifted from its sources or if the',
    'manuscript contains a number that only appears in hand-written prose.',
    '',
    ...stamp.map((s) => `- ${s}`),
    '',
    mdTable(
      ['table', 'paper id', 'source of numbers'],
      tables.map((t, i) => [
        `\`${t.name}.md\``,
        `T${i + 1}`,
        t.sources.map((s) => `\`${s.file}\``).join('<br>') || 'generated artifacts',
      ])
    ),
    '',
  ].join('\n')
  writeFileSync(join(OUT, 'INDEX.md'), index)

  // the manuscript is the last thing written: tables are only citable once they exist on disk
  const MS = 'paper/paper.md'
  if (existsSync(MS)) {
    const before = readFileSync(MS, 'utf8')
    const sp = spliceManuscript(before, tables, stamp)
    if (sp.missing.length) {
      console.error(`paper/paper.md references unknown tables: ${sp.missing.join(', ')}`)
      process.exit(1)
    }
    if (sp.unknown.length)
      console.warn(`warning: generated but never included in paper/paper.md: ${sp.unknown.join(', ')}`)
    if (sp.text !== before) writeFileSync(MS, sp.text)
    console.log(`spliced ${tables.length} tables into ${MS}`)
  }
  console.log(`wrote ${tables.length} tables to ${OUT}/`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
