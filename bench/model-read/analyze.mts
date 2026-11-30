// SPDX-License-Identifier: Apache-2.0
/**
 * Read-side statistics over the JSONL that collect.mts produced.
 *
 * Collection is expensive (GPU) and analysis is cheap and re-runnable, so they are separate entry
 * points: a scorer fix is `--rescore=1` over stored rows, never a re-run of the model.
 *
 * Bins: the unit of observation is ONE ANSWERED QUESTION, not one payload.
 * Pairing: the same (model, lang, corpus, qstyle, arm, item, depth, block, facts) probed in
 * different formats is a paired design -> McNemar on discordant pairs. Unpaired t-tests would throw
 * away most of the power.
 *
 * CONDITION, not just model: a run is identified by (model, lang, corpus, qstyle). Feeding two runs
 * that differ in `qstyle` into one analysis used to pool them silently — the pairing key had no
 * condition in it, so a "question style" factor disappeared and McNemar paired answers to DIFFERENT
 * questions. The condition is now part of the key, and a comparison across conditions belongs in
 * `pairwise-compare.mts` (question-level pairing across runs), not here.
 *
 * Run: npx tsx bench/model-read/analyze.mts [files...] [--blocks=protocol,replicate]
 *        [--arm=bind|all] [--ref=<format>] [--maxitem=N] [--rescore=1] [--json=<file>]
 * `--json=<file>` writes the same numbers the table prints, machine-readable, for `paper/gen-tables.mts`.
 */
import { pathToFileURL } from 'node:url'
import { mcNemar, slope, wilsonStr } from '../lib/stats.mts'
import { grade } from '../lib/answer-score.mts'
import { outFiles, readMany } from '../lib/jsonl.mts'
import { flag, flagOpt, hasFlag, knownFlags, numFlag, positional } from '../lib/cli.mts'

export interface Row {
  model: string
  lang: string
  arm: string
  item: number
  depth: number
  format: string
  facts: number
  block: string
  rep: number
  corpus?: string
  qstyle?: string
  got: boolean[]
  correct: number
  missing: number
  accuracy: number
  error?: string
  raw?: string
  echoes?: number
  answered?: number
  expected?: string[]
}

/** One (condition, format) cell — what a paper table row is made of. */
export interface Cell {
  model: string
  block: string
  arm: string
  lang: string
  corpus: string
  qstyle: string
  format: string
  /** answered questions (the unit of observation) */
  n: number
  correct: number
  acc: number
  ci: string
  /** share of questions with no usable answer (missing answer line, or the question restated) */
  noans: number
  /** accuracy restricted to questions that were actually answered */
  accAnswered: number
  byDepth: Array<{ depth: number, k: number, n: number }>
  slope: number
  vsRef: { ref: string, bOnly: number, cOnly: number, z: number | null, note: string } | null
}

export interface Condition {
  model: string
  block: string
  arm: string
  lang: string
  corpus: string
  qstyle: string
  cells: Cell[]
  /** max minus min mean accuracy across formats in this condition */
  spread: number
  /** mean per-item SD across replicate seeds (pp); NaN when the condition has no replicates */
  noiseFloor: number
  answers: number
}

export interface LoadOpts {
  /** recompute hits from stored raw text, so a scorer fix does not need a model re-run */
  rescore?: boolean
  /** restrict to a payload subset so two runs with different --items stay comparable */
  maxItem?: number
}

function load(files: string[], opts: LoadOpts): Row[] {
  const rows = readMany<Row>(files)
  return rows
    .filter(r => !r.error)
    .filter(r => r.item === undefined || r.item <= (opts.maxItem ?? Number.POSITIVE_INFINITY))
    .map(r => {
      if (opts.rescore && r.raw && r.expected) {
        const g = grade(r.expected, r.raw)
        r.got = g.hits
        r.correct = g.correct
        r.missing = g.missing
        r.echoes = g.echoes ?? 0
        r.answered = g.answered ?? 0
      }
      return r
    })
}

/** The design condition a row belongs to. Two rows with different conditions are NOT the same cell. */
function conditionOf(r: Row): string {
  return [r.model, r.block, r.arm, r.lang ?? '-', r.corpus ?? '-', r.qstyle ?? 'default'].join('|')
}

/** `ref`: compare every arm against a FIXED reference format (default: the best-scoring one).
 * Needed for key-style questions where the reference is a design choice, not the observed winner. */
export function conditions(rows: Row[], block: string, wantArm: string | null, ref: string | null = null): Condition[] {
  // Score with the CURRENT scorer whenever the raw reply is on the row. A scorer fix is a rescore and
  // never a re-run of the model, and this function is what `paper/gen-tables.mts` reads: if it trusted
  // the stored `got` vector, a table could cite yesterday's score while the fingerprint stamped on it
  // names today's scorer (the mirrored-terminator strip changed one arm by 21.9 pp).
  for (const r of rows) {
    if (r.raw && r.expected?.length) {
      const g = grade(r.expected, r.raw)
      r.got = g.hits
      r.correct = g.correct
      r.missing = g.missing
      r.echoes = g.echoes ?? 0
      r.answered = g.answered ?? 0
    }
  }
  const byCond = new Map<string, Row[]>()
  // the floor arm (arm='single') is a different payload (flat, no decoys); pooling it biases
  // whichever format is used for the floor probe
  for (const r of rows) {
    if (r.block !== block || (wantArm && r.arm !== wantArm)) continue
    const key = conditionOf(r)
    const list = byCond.get(key) ?? []
    byCond.set(key, list)
    list.push(r)
  }

  const out: Condition[] = []
  for (const [key, rs] of byCond) {
    const [model, blk, armName, lang, corpus, qstyle] = key.split('|')
    const formats = [...new Set(rs.map(r => r.format))].sort()
    const depths = [...new Set(rs.map(r => r.depth))].sort((a, b) => a - b)

    const perFmt = new Map<string, { k: number, n: number, answers: Map<string, boolean> }>()
    for (const f of formats) perFmt.set(f, { k: 0, n: 0, answers: new Map() })
    for (const r of rs) {
      const pf = perFmt.get(r.format)!
      r.got.forEach((h, i) => {
        pf.n++
        pf.k += h ? 1 : 0
        // align by key (arm|item|depth|rep|idx), not by insertion order
        pf.answers.set(`${r.arm}|${r.item}|${r.depth}|${r.rep}|${i}`, h)
      })
    }
    const mean = (f: string) => {
      const p = perFmt.get(f)!
      return p.n ? (100 * p.k) / p.n : Number.NaN
    }
    const best = ref && formats.includes(ref) ? ref : formats.reduce((a, b) => (mean(b) > mean(a) ? b : a), formats[0])
    // noans% = share of questions with NO usable answer (answer line absent, or the question was
    // restated instead of answered). acc|ans = accuracy restricted to actually answered questions.
    const answeredOf = (f: string) => {
      const rr = rs.filter(r => r.format === f)
      const tot = rr.reduce((a, r) => a + r.facts, 0)
      // A row collected before `answered` was stored must not read as "0% no usable answer": that
      // silence is how an echo-heavy arm starts looking like a low-accuracy arm. Re-grade the stored
      // raw text instead of trusting an absent field. Same scorer, same function, one definition.
      const ans = rr.reduce((a, r) => a + (r.answered ?? grade(r.expected ?? [], r.raw ?? '').answered ?? r.facts), 0)
      return { tot, ans }
    }

    const cells: Cell[] = formats.map((f) => {
      const pf = perFmt.get(f)!
      const { tot, ans } = answeredOf(f)
      const byDepth = depths.map((d) => {
        let k = 0
        let n = 0
        for (const r of rs) if (r.format === f && r.depth === d) { k += r.correct; n += r.facts }
        return { depth: d, k, n }
      })
      const refKeys = [...perFmt.get(best)!.answers.keys()].filter(k => pf.answers.has(k))
      const m = mcNemar(
        refKeys.map(k => perFmt.get(best)!.answers.get(k)!),
        refKeys.map(k => pf.answers.get(k)!),
      )
      return {
        model,
        block: blk,
        arm: armName,
        lang,
        corpus,
        qstyle,
        format: f,
        n: pf.n,
        correct: pf.k,
        acc: mean(f),
        ci: wilsonStr(pf.k, pf.n),
        noans: tot ? (100 * (tot - ans)) / tot : Number.NaN,
        accAnswered: ans ? (100 * rs.filter(r => r.format === f).reduce((a, r) => a + r.correct, 0)) / ans : Number.NaN,
        byDepth,
        slope: slope(depths, byDepth.map(x => (x.n ? (100 * x.k) / x.n : Number.NaN))) ?? Number.NaN,
        vsRef: f === best
          ? null
          : { ref: best, bOnly: m.b_only, cOnly: m.c_only, z: m.z ?? null, note: m.note },
      }
    })

    // noise floor from the replicate block: per-answer SD across seeds within a cell
    const seedCells = new Map<string, number[]>()
    for (const r of rs) {
      const list = seedCells.get(`${r.format}|${r.item}|${r.depth}`) ?? []
      seedCells.set(`${r.format}|${r.item}|${r.depth}`, list)
      list.push(r.accuracy)
    }
    const sds = [...seedCells.values()].filter(a => a.length > 1).map(a => {
      const m = a.reduce((x, y) => x + y, 0) / a.length
      return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1)) * 100
    })

    const ms = cells.map(c => c.acc).filter(Number.isFinite)
    out.push({
      model,
      block: blk,
      arm: armName,
      lang,
      corpus,
      qstyle,
      cells,
      spread: ms.length ? Math.max(...ms) - Math.min(...ms) : Number.NaN,
      noiseFloor: sds.length ? sds.reduce((a, b) => a + b, 0) / sds.length : Number.NaN,
      answers: rs.reduce((a, r) => a + r.facts, 0),
    })
  }
  return out.sort((a, b) => a.model.localeCompare(b.model) || a.lang.localeCompare(b.lang) || a.qstyle.localeCompare(b.qstyle))
}

export function printConditions(conds: Condition[], ref: string | null = null): void {
  for (const c of conds) {
    console.log(
      `\n########## ${c.model} [block=${c.block} arm=${c.arm} lang=${c.lang} corpus=${c.corpus} qstyle=${c.qstyle}] answers=${c.answers}`,
    )
    const table = [[
      'format',
      'acc% [95%CI]',
      'n',
      'noans%',
      'acc|ans',
      ref ? `vs ref=${c.cells.find(x => !x.vsRef)?.format} (McNemar)` : 'vs best (McNemar)',
      ...c.cells[0]!.byDepth.map(d => `d${d.depth}%`),
    ]]
    for (const cell of c.cells) {
      table.push([
        cell.format,
        `${cell.acc.toFixed(1)} [${cell.ci}]`,
        String(cell.n),
        `${cell.noans.toFixed(0)}`,
        `${cell.accAnswered.toFixed(1)}`,
        cell.vsRef
          ? `${cell.vsRef.bOnly}/${cell.vsRef.cOnly} z=${cell.vsRef.z?.toFixed(2)} ${cell.vsRef.note}`
          : '(reference)',
        ...cell.byDepth.map(d => (d.n ? (100 * d.k / d.n).toFixed(1) : '-')),
      ])
    }
    const w = table[0]!.map((_, i) => Math.max(...table.map(r => String(r[i]).length)))
    for (const r of table) console.log(r.map((c2, i) => String(c2).padEnd(w[i])).join(' | '))
    console.log(`slope pp/level  ${c.cells.map(x => `${x.format}:${x.slope.toFixed(2)}`).join(' ')}`)
    console.log(`spread (max-min mean): ${c.spread.toFixed(1)} pp`)
    if (Number.isFinite(c.noiseFloor)) console.log(`noise floor (mean per-item SD across seeds): ${c.noiseFloor.toFixed(1)} pp`)
  }
}

/** Guard: rows whose condition differs from the first row's, so a merged input is visible. */
function conditionAudit(rows: Row[]): string[] {
  const seen = new Map<string, number>()
  for (const r of rows) seen.set(conditionOf(r), (seen.get(conditionOf(r)) ?? 0) + 1)
  return [...seen].map(([k, n]) => `${k} (${n} rows)`)
}

async function main(): Promise<void> {
  // flags are only read here, never at module scope: an importer must not inherit our argv
  const files = positional()
  const blocks = flag('blocks', 'protocol').split(',')
  const arm = flag('arm', 'bind')
  const jsonOut = flagOpt('json')
  knownFlags(['blocks', 'arm', 'ref', 'maxitem', 'rescore', 'json'])

  const rows = load(files.length ? files : outFiles('bench/model-read/out'), {
    rescore: hasFlag('rescore'),
    maxItem: numFlag('maxitem', Number.POSITIVE_INFINITY),
  })
  console.log(`loaded ${rows.length} rows from ${files.length || 'all'} file(s)`)
  console.log(`conditions: ${conditionAudit(rows).join('; ')}`)

  const conds: Condition[] = []
  for (const b of blocks) {
    const found = conditions(rows, b, arm === 'all' ? null : arm, flagOpt('ref'))
    if (!found.length) {
      // Silence here is a filter mistake, not a finding: the default --arm is `bind`, and most runs
      // in out/ are `cs` or `single`. Name what the files actually hold.
      const arms = new Map<string, number>()
      for (const r of rows) arms.set(String(r.arm), (arms.get(String(r.arm)) ?? 0) + 1)
      console.log(
        `  [block=${b}] no rows. arms present: ${[...arms]
          .map(([k, n]) => `${k}(${n})`)
          .join(' ')} — pass --arm=<name> or --arm=all`,
      )
      continue
    }
    conds.push(...found)
  }
  printConditions(conds, flagOpt('ref'))
  if (jsonOut) {
    const { writeFile } = await import('node:fs/promises')
    await writeFile(jsonOut, `${JSON.stringify({ conditions: conds }, null, 2)}\n`)
    console.log(`wrote ${jsonOut}`)
  }
}

// Importable by paper/gen-tables.mts without running the CLI.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
