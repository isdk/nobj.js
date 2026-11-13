// SPDX-License-Identifier: Apache-2.0
/**
 * Replay the tolerance ladder over RECORDED model output. No model call, no GPU: the rows are already
 * on disk (bench/model-write/out/*.jsonl), so the ladder's effect is measured on the same bytes for
 * every rung — perfectly paired, which is what makes the per-rung deltas meaningful.
 *
 * Why replay instead of a fresh model run: the ladder varies the READER. Re-reading the same replies
 * isolates the parser-side effect; varying the prompt (factor A: bare / shape / named) is a separate
 * run and must not be mixed into this table (bench/model-write/README.md records a P0 round where the
 * instruction text and the reader varied together and the conclusion was uninterpretable).
 *
 * Refuses to run on a broken instrument (rungIssues) or against a stale build, same rule as
 * bench/model-write/readers.mts: benching an old parser is worse than not benching.
 *
 * Run: pnpm bench:tolerance                       # every writer-side jsonl, table on stdout
 *      npx tsx bench/tolerance/collect.mts bench/model-write/out/writer-1b.jsonl
 */
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { corpusSha } from '@isdk/nobj-conformance'
import {
  codeProvenance,
  serialisable,
  staleness,
  type SerialisableProvenance,
} from '../../conformance/provenance.ts'
import { LADDER, ladderReaders, rungIssues } from './ladder.mts'
import { compareRungs, recordingReader } from './score.mts'
import { diffRungs, goldEffect, tallyDiffs, type RungDiff, type GoldEffect } from './distance.mts'
import { keyCompliance, type Compliance } from './key-compliance.mts'
import { gradeRows, recallPct, type Cell, type Row } from '../model-write/field-score.mts'
import { nobjParse, type LeafMap } from '../model-write/readers.mts'
import { readRows } from '../lib/jsonl.mts'

/**
 * The code that judges these numbers: this directory plus the parser it drives. Uncommitted
 * judging code is as unreproducible as an uncommitted implementation, so it is part of the stamp
 * (`conformance/provenance.ts`) and part of the gate.
 */
const SCORER = ['bench/tolerance', 'src']

export interface LadderRun {
  /** code state at collection time: which implementation, which criteria, which scorer */
  code?: SerialisableProvenance
  /** sha256 of the recorded model output these numbers were scored from. The replies are committed,
   *  so this is what makes "we re-scored the same bytes" checkable — and what invalidates a row when
   *  someone edits a recorded reply. */
  inputSha?: string
  /** source jsonl, for provenance in the report */
  file: string
  cells: Array<{ cell: string; rung: string; recall: number; rowfail: number; rows: number; fields: number }>
  /**
   * The same rows scored with KEY-EXACT matching. Without this pass the ladder cannot see the
   * key-name tolerance at all: field-score matches gold keys to read keys with its own keyNorm, so a
   * reader that keeps `official_language` gets credit as if it had resolved the declared label. The
   * gap between the two passes IS the C3 quantity — what we pay for letting the model name fields.
   */
  exactCells: Array<{ cell: string; rung: string; recall: number; rowfail: number }>
  deltas: Array<{
    cell: string
    from: string
    to: string
    deltaPp: number
    gained: number
    lost: number
    z: number | null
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
  compliance: Array<{ cell: string } & Compliance>
  /** the leaf maps, kept so report.mts can show the concrete rows a delta came from */
  maps: Array<{ cell: string; row: number; byRung: Record<string, LeafMap | null> }>
  /** what the input bytes look like, so a 0% bracket row is interpretable rather than suspicious */
  provenance: { rows: number; fenced: number; strictJsonParses: number }
}

const NAMED = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const files = NAMED.length ? NAMED : ['bench/model-write/out/writer-1b.jsonl']

export async function runLadder(file: string, rows: Row[]): Promise<LadderRun> {
  const issues = rungIssues(LADDER)
  if (issues.length) throw new Error(`ladder is not runnable:\n  ${issues.join('\n  ')}`)

  const parse = await nobjParse()
  const buckets: Array<Array<LeafMap | null>> = []
  const readers = ladderReaders(parse).map((r) => recordingReader(r, buckets))
  const graded = await gradeRows(rows, readers)

  const cells = [...graded.cells.values()].map((c: Cell) => ({
    cell: c.cell,
    rung: c.reader,
    recall: recallPct(c),
    rowfail: c.rowfail,
    rows: c.rows,
    fields: c.fields,
  }))

  // second pass, fresh readers, exact key matching: the same bytes, a stricter notion of "found"
  const exact = await gradeRows(rows, ladderReaders(parse), { keyexact: true })
  const exactCells = [...exact.cells.values()].map((c: Cell) => ({
    cell: c.cell,
    rung: c.reader,
    recall: recallPct(c),
    rowfail: c.rowfail,
  }))

  const cellIds = [...new Set(rows.map((r) => `${r.corpus}|${r.arm}`))]
  const deltas: LadderRun['deltas'] = []
  const distance: LadderRun['distance'] = []
  for (const cell of cellIds) {
    for (let i = 1; i < LADDER.length; i++) {
      const from = LADDER[i - 1]
      const to = LADDER[i]
      const cmp = compareRungs(graded, cell, from.id, to.id)
      deltas.push({
        cell,
        from: from.id,
        to: to.id,
        deltaPp: cmp.deltaPp,
        gained: cmp.bOnly,
        lost: cmp.cOnly,
        z: cmp.z,
        note: cmp.note,
      })

      const steps: Array<{ diff: RungDiff; effect: GoldEffect }> = rows
        .filter((r) => `${r.corpus}|${r.arm}` === cell)
        .map((r) => {
          const idx = rows.indexOf(r)
          const prev = buckets[i - 1][idx]
          const cur = buckets[i][idx]
          return { diff: diffRungs(prev, cur), effect: goldEffect(prev, cur, r.gold ?? {}) }
        })
      const t = tallyDiffs(steps)
      distance.push({
        cell,
        from: from.id,
        to: to.id,
        gained: t.gained,
        lost: t.lost,
        changed: t.changed,
        helped: t.helped,
        hurt: t.hurt,
      })
    }
  }

  const compliance: LadderRun['compliance'] = []
  for (const cell of cellIds) {
    const agg: Compliance = {
      typed: 0,
      exact: 0,
      normalizedOnly: 0,
      invented: 0,
      decorated: 0,
      coveredLabels: 0,
      missedLabels: [],
      classes: [],
    }
    const covered: number[] = []
    for (const r of rows.filter((x) => `${x.corpus}|${x.arm}` === cell)) {
      const c = keyCompliance(r.gold ?? {}, r.raw ?? '')
      agg.typed += c.typed
      agg.exact += c.exact
      agg.normalizedOnly += c.normalizedOnly
      agg.invented += c.invented
      agg.decorated += c.decorated
      covered.push(c.coveredLabels)
    }
    agg.coveredLabels = covered.reduce((a, b) => a + b, 0)
    agg.missedLabels = []
    compliance.push({ cell, ...agg })
  }

  const maps: LadderRun['maps'] = rows.map((r, idx) => ({
    cell: `${r.corpus}|${r.arm}`,
    row: idx,
    byRung: Object.fromEntries(LADDER.map((rung, i) => [rung.id, buckets[i][idx]])),
  }))

  const fenced = rows.filter((r) => /^\s*```/.test(r.raw ?? '')).length
  const strictJsonParses = rows.filter((r) => {
    try {
      JSON.parse((r.raw ?? '').trim())
      return true
    } catch {
      return false
    }
  }).length
  return {
    file,
    inputSha: createHash('sha256').update(readFileSync(file)).digest('hex'),
    cells,
    exactCells,
    deltas,
    distance,
    compliance,
    maps,
    code: serialisable(codeProvenance({ scorer: SCORER })),
    provenance: { rows: rows.length, fenced, strictJsonParses },
  }
}

/** The ladder is scored from recorded replies, so the only variable is the reader: an uncommitted
 *  reader means the numbers belong to code that no one can check out again. */
function gate(argv: string[]): number {
  const problems = staleness(codeProvenance({ scorer: SCORER }), { corpus: corpusSha() })
  if (!problems.length) return 0
  if (argv.includes('--allow-dirty=dev')) {
    console.error(`exploratory run (--allow-dirty=dev): ${problems.join('; ')}`)
    return 0
  }
  for (const p of problems) console.error(p)
  console.error(
    'refusing to score: these numbers could not be cited. Commit, or pass --allow-dirty=dev for a scratch run.'
  )
  return 1
}

if (process.argv[1] && basename(process.argv[1]) === 'collect.mts') {
  if (gate(process.argv.slice(2))) process.exit(1)
  const out: LadderRun[] = []
  for (const f of files) {
    const rows = readRows<Row>(f)
    const run = await runLadder(f, rows)
    out.push(run)
    console.log(
      `\n== ${f} — ${rows.length} recorded replies (${run.provenance.fenced} fenced, ` +
        `${run.provenance.strictJsonParses} parse as strict JSON), ${LADDER.length} rungs`
    )
    const cellIds = [...new Set(rows.map((r) => `${r.corpus}|${r.arm}`))]
    console.log('cell'.padEnd(16) + LADDER.map((r) => r.id.padStart(7)).join(''))
    for (const cell of cellIds) {
      const line = LADDER.map((r) => {
        const c = run.cells.find((x) => x.cell === cell && x.rung === r.id)
        return (c ? c.recall.toFixed(1) : '-').padStart(7)
      })
      console.log(cell.padEnd(16) + line.join(''))
    }
    console.log('\nrecall with KEY-EXACT matching (what a consumer that indexes by declared name sees)')
    for (const cell of cellIds) {
      const line = LADDER.map((r) =>
        (run.exactCells.find((x) => x.cell === cell && x.rung === r.id)?.recall ?? NaN).toFixed(1).padStart(7)
      )
      console.log(cell.padEnd(16) + line.join(''))
    }
    console.log('\nkey compliance (typed / exact / normalized-only / invented / decorated)')
    for (const c of run.compliance)
      console.log(
        `  ${c.cell.padEnd(16)} ${c.typed} / ${c.exact} / ${c.normalizedOnly} / ${c.invented} / ${c.decorated}`
      )

    // paired significance per cell (McNemar inside compareRungs), kept separate from recall
    console.log('\npaired deltas (pp, discordant fields, significance)')
    for (const d of run.deltas.filter((d) => d.gained || d.lost))
      console.log(
        `  ${d.cell.padEnd(16)} ${d.from}->${d.to} ${d.deltaPp >= 0 ? '+' : ''}${d.deltaPp.toFixed(1)}pp  ${d.gained}:${d.lost}  ${d.note}`
      )
  }
  // deterministic name from the inputs: a bench artifact must not change because the clock did
  const tag = files.map((f) => basename(f).replace(/\.jsonl$/, '')).join('+')
  const path = `bench/tolerance/out/ladder-${tag}.json`
  const { mkdirSync, writeFileSync } = await import('node:fs')
  mkdirSync('bench/tolerance/out', { recursive: true })
  writeFileSync(path, JSON.stringify(out, null, 1))
  console.log(`\nwrote ${path}`)
  console.log('then: pnpm bench:tolerance:report')
}
