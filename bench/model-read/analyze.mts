// SPDX-License-Identifier: Apache-2.0
/**
 * Read-side statistics over the JSONL that collect.mts produced.
 *
 * Collection is expensive (GPU) and analysis is cheap and re-runnable, so they are separate entry
 * points: a scorer fix is `--rescore=1` over stored rows, never a re-run of the model.
 *
 * Bins: the unit of observation is ONE ANSWERED QUESTION, not one payload.
 * Pairing: the same (model, lang, arm, item, depth, block, facts) probed in different formats is a
 * paired design -> McNemar on discordant pairs. Unpaired t-tests would throw away most of the power.
 *
 * Run: npx tsx bench/model-read/analyze.mts [files...] [--blocks=protocol,replicate]
 *        [--arm=bind|all] [--ref=<format>] [--maxitem=N] [--rescore=1]
 */
import { mcNemar, slope, wilsonStr } from '../lib/stats.mts'
import { grade } from '../lib/answer-score.mts'
import { outFiles, readMany } from '../lib/jsonl.mts'
import { flag, flagOpt, hasFlag, knownFlags, numFlag, positional } from '../lib/cli.mts'

interface Row {
  model: string
  lang: string
  arm: string
  item: number
  depth: number
  format: string
  facts: number
  block: string
  rep: number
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

// --rescore=1 recomputes hits from the stored raw text, so a scorer fix can be applied to an
// existing run without paying for the model again (and echo behaviour becomes measurable).
const RESCORE = hasFlag('rescore')
// restrict to a payload subset so two runs with different --items stay comparable
const MAXITEM = numFlag('maxitem', Number.POSITIVE_INFINITY)
// compare every arm against a FIXED reference format (default: the best-scoring one). Needed for
// key-style questions where the reference is a design choice, not the observed winner.
const REF = flagOpt('ref') ?? null

function load(files: string[]): Row[] {
  const rows = readMany<Row>(files)
  return rows
    .filter(r => !r.error)
    .filter(r => r.item === undefined || r.item <= MAXITEM)
    .map(r => {
      if (RESCORE && r.raw && r.expected) {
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

function analyze(rows: Row[], block: string, wantArm: string | null) {
  const byModel = new Map<string, Row[]>()
  // the floor arm (arm='single') is a different payload (flat, no decoys); pooling it biases
  // whichever format is used for the floor probe
  for (const r of rows) {
    if (r.block !== block || (wantArm && r.arm !== wantArm)) continue
    const list = byModel.get(r.model) ?? []
    byModel.set(r.model, list)
    list.push(r)
  }

  if (!byModel.size) {
    // Silence here is a filter mistake, not a finding: the default --arm is `bind`, and most runs
    // in out/ are `cs` or `single`. Name what the files actually hold.
    const arms = new Map<string, number>()
    for (const r of rows) arms.set(String(r.arm), (arms.get(String(r.arm)) ?? 0) + 1)
    console.log(
      `  [block=${block}] no rows. arms present: ${[...arms]
        .map(([k, n]) => `${k}(${n})`)
        .join(' ')} — pass --arm=<name> or --arm=all`,
    )
    return
  }

  for (const [model, rs] of byModel) {
    const formats = [...new Set(rs.map(r => r.format))].sort()
    const depths = [...new Set(rs.map(r => r.depth))].sort((a, b) => a - b)
    console.log(`\n########## ${model} [block=${block}] answers=${rs.reduce((a, r) => a + r.facts, 0)}`)

    const perFmt = new Map<string, { k: number; n: number; answers: Map<string, boolean> }>()
    for (const f of formats) perFmt.set(f, { k: 0, n: 0, answers: new Map() })
    for (const r of rs) {
      const pf = perFmt.get(r.format)!
      r.got.forEach((h, i) => {
        pf.n++
        pf.k += h ? 1 : 0
        pf.answers.set(`${r.arm}|${r.item}|${r.depth}|${r.rep}|${i}`, h)
      })
    }
    const mean = (f: string) => {
      const p = perFmt.get(f)!
      return p.n ? (100 * p.k) / p.n : Number.NaN
    }
    const best = REF && formats.includes(REF) ? REF : formats.reduce((a, b) => (mean(b) > mean(a) ? b : a), formats[0])
    // noans% = share of questions with NO usable answer (answer line absent, or the question was
    // restated instead of answered). acc|ans = accuracy restricted to actually answered questions.
    const noansPct = (f: string) => {
      const rr = rs.filter(r => r.format === f)
      const tot = rr.reduce((a, r) => a + r.facts, 0)
      const ans = rr.reduce((a, r) => a + (r.answered ?? r.facts), 0)
      return tot ? `${(100 * (tot - ans) / tot).toFixed(0)}` : '-'
    }
    const accAns = (f: string) => {
      const rr = rs.filter(r => r.format === f)
      const ans = rr.reduce((a, r) => a + (r.answered ?? r.facts), 0)
      return ans ? `${(100 * rr.reduce((a, r) => a + r.correct, 0) / ans).toFixed(1)}` : '-'
    }
    const depthAcc = (f: string, d: number): { k: number; n: number } => {
      let k = 0
      let n = 0
      for (const r of rs) if (r.format === f && r.depth === d) { k += r.correct; n += r.facts }
      return { k, n }
    }

    const table = [[
      'format',
      'acc% [95%CI]',
      'n',
      'noans%',
      'acc|ans',
      REF ? `vs ref=${REF} (McNemar)` : 'vs best (McNemar)',
      ...depths.map(d => `d${d}%`),
    ]]
    for (const f of formats) {
      const pf = perFmt.get(f)!
      const dAcc = depths.map(d => {
        const { k, n } = depthAcc(f, d)
        return n ? (100 * k / n).toFixed(1) : '-'
      })
      // align by key (arm|item|depth|rep|idx), not by insertion order
      const keys = [...perFmt.get(best)!.answers.keys()].filter(k => pf.answers.has(k))
      const paired = f === best
        ? '(reference)'
        : (() => {
            const m = mcNemar(keys.map(k => perFmt.get(best)!.answers.get(k)!), keys.map(k => pf.answers.get(k)!))
            return `${m.b_only}/${m.c_only} z=${m.z?.toFixed(2)} ${m.note}`
          })()
      table.push([f, `${mean(f).toFixed(1)} [${wilsonStr(pf.k, pf.n)}]`, String(pf.n), noansPct(f), accAns(f), paired, ...dAcc])
    }
    const w = table[0].map((_, i) => Math.max(...table.map(r => String(r[i]).length)))
    for (const r of table) console.log(r.map((c, i) => String(c).padEnd(w[i])).join(' | '))

    // depth slope per format, computed on per-depth accuracies
    const sl = formats.map(f => {
      const ys = depths.map(d => {
        const { k, n } = depthAcc(f, d)
        return n ? (100 * k) / n : Number.NaN
      })
      return `${f}:${(slope(depths, ys) ?? Number.NaN).toFixed(2)}`
    })
    console.log('slope pp/level  ' + sl.join(' '))
    const ms = formats.map(mean)
    console.log(`spread (max-min mean): ${(Math.max(...ms) - Math.min(...ms)).toFixed(1)} pp`)

    // noise floor from the replicate block: per-answer SD across seeds within a cell
    const cells = new Map<string, number[]>()
    for (const r of rs) {
      const key = `${r.format}|${r.item}|${r.depth}`
      const list = cells.get(key) ?? []
      cells.set(key, list)
      list.push(r.accuracy)
    }
    const sds = [...cells.values()].filter(a => a.length > 1).map(a => {
      const m = a.reduce((x, y) => x + y, 0) / a.length
      return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1)) * 100
    })
    if (sds.length) {
      console.log(`noise floor (mean per-item SD across seeds, ${sds.length} cells): ${(sds.reduce((a, b) => a + b, 0) / sds.length).toFixed(1)} pp`)
    }
  }
}

const files = positional()
const blocks = flag('blocks', 'protocol').split(',')
const arm = flag('arm', 'bind')
knownFlags(['blocks', 'arm', 'ref', 'maxitem', 'rescore'])

const rows = load(files.length ? files : outFiles('bench/model-read/out'))
console.log(`loaded ${rows.length} rows from ${files.length || 'all'} file(s)`)

for (const b of blocks) analyze(rows, b, arm === 'all' ? null : arm)
