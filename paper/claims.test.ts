// SPDX-License-Identifier: Apache-2.0
/**
 * The comparative-claim gate.
 *
 * `paper.test.ts` proves that a number in the prose exists in some generated table. It cannot prove
 * the other half of a claim: _which two rows_ were compared, and whether they came from the same
 * run. Both failure modes happened in this manuscript — "moves the score more than any label style"
 * stood next to an 86.1 pp naming spread in another table, and "at most 8.3 pp" stood next to a
 * −10.6 pp row in `indentation`. A gate that only checks existence cannot see either.
 *
 * So every sentence in the manuscript that ranks or bounds a treatment is registered here, against
 * the tables that carry both ends of it, and a stated ceiling is checked against the effect sizes
 * those tables actually print. Adding a big row to a table, or a superlative to a sentence, fails
 * this suite until the comparison behind it is written down.
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buildTables, renderTable } from './gen-tables.mts'

interface Claim {
  /** verbatim fragment of manuscript prose (outside generated table blocks) */
  text: string
  /** the tables whose rows carry both ends of the comparison */
  tables: string[]
  /** what a reader would otherwise assume, stated so the scope is reviewable */
  why: string
  /** a superlative about the study design (which tier was run, what was replayed), not an effect size */
  design?: boolean
  /**
   * a stated ceiling. It must hold for every generated table except the ones listed below, each with
   * a reason: excluding a table from a bound is a claim about the paper, so it is written down
   * rather than noticed later.
   */
  bound?: { maxPp: number; excludes: Array<{ table: string; reason: string }> }
}

/**
 * ranking and bounding phrases that assert a comparison, and so need a named pair of tables. Scoped to
 * comparisons between treatments: "degeneration never appears on the 2B" is a bare observation with one
 * arm at one tier, while "costs less than the naming spread" is a claim whose ends have to be named.
 */
const MARKERS =
  /\b(more than|less than|fewer than|greater than|larger than|smaller than|wider than|higher than|lower than|better than|worse than|nearest|closest|outranks|at most|no more than|up to|largest|biggest|single worst|combined|twice|tens of|retires earlier|falls with|does not survive|sits higher)\b/i

const CLAIMS: Claim[] = [
  {
    text: 'a gap wider than the whole serialization spread at any tier',
    tables: ['keyname-1b', 'formats-by-scale'],
    why: 'the placeholder-label contrast (5.3 against 85.6) against the widest serialization spread at any tier (23.3 at 1B); two different runs, so this compares magnitudes and makes no paired claim',
  },
  {
    text: 'more than twice the largest naming-convention contrast (**16.4 pp**)',
    tables: ['wording', 'keyname-1b'],
    why: '37.8 pp is the largest wording effect in the wording table; 16.4 pp is the widest gap between naming conventions in keyname-1b with the placeholder arm excluded, which that table prints so this sentence can be checked',
  },
  {
    text: 'a larger effect than the entire key-naming spread in the same table',
    tables: ['wording'],
    why: '§5.3 ranks wording against the naming conventions shown in that one table (5.8 pp apart), not against the placeholder arm of keyname-1b; the wording note states both numbers',
  },
  {
    text: 'the largest row left standing works through whether the model answers at all rather than through what it understood',
    tables: ['indentation', 'stop', 'punctuation'],
    why: 'the same statement the abstract makes about the non-headline effects: in those tables the biggest contrast is a change in answer availability (`noans%`), not in accuracy among answered questions; §2.1 points at Table `indentation` for it',
  },
  {
    text: 'moves the score by at most **12.5 pp**',
    tables: ['stop', 'indentation', 'register', 'punctuation', 'coherence'],
    why: 'the ceiling on everything that is not naming, wording or the serialization choice itself; the row that reaches it works through whether the model answers at all',
    bound: {
      maxPp: 12.5,
      excludes: [
        {
          table: 'keyname-1b',
          reason: 'the naming axis, whose size the same abstract states as its own number',
        },
        { table: 'keyname-1b-cpu', reason: 'that naming axis replayed on a second backend' },
        { table: 'keyname-2b', reason: 'the naming axis at the next tier' },
        {
          table: 'keyname-08b',
          reason: 'the naming axis inside the other family, at the smallest checkpoint run',
        },
        {
          table: 'wording',
          reason: 'the wording axis, whose size the same abstract states as its own number',
        },
        {
          table: 'formats-by-scale',
          reason: 'the serialization spread, stated as its own number in the same abstract',
        },
        {
          table: 'indent-fidelity',
          reason:
            'its large columns are how far a reader falls short of a document ceiling: a statement about the reader, not a model treatment contrast',
        },
      ],
    },
  },
  {
    text: 'spread falls with size: **5.9 pp** at 0.8B, **4.4 pp** at 2B, **0.0 pp** at 4B',
    tables: ['formats-by-scale'],
    why: 'the ladder inside one family (Qwen3.5 0.8B/2B/4B); the spread row of that table prints all three',
  },
  {
    text: 'the 0.8B Qwen checkpoint reaches a higher mean over these arms than the 1B MiniCPM checkpoint',
    tables: ['formats-by-scale'],
    why: 'the across-families half of the same claim: the mean-over-arms row is printed next to the spread row so the ordering can be read off, not asserted',
  },
  {
    text: 'collapses there too (49.2% against a 96.9% best arm',
    tables: ['keyname-08b'],
    why: 'the placeholder arm replicated in the second family at 0.8B',
  },
  {
    text: 'families is the floor: 5.3% at MiniCPM5-1B against 49.2% at Qwen3.5-0.8B',
    tables: ['keyname-1b', 'keyname-08b'],
    why: 'two different floors for the same arm, which is why the paper refuses a curve over size',
  },
  {
    text: 'the format spread runs 5.9 → 4.4 → 0.0 pp',
    tables: ['formats-by-scale'],
    why: '§6 restates the same-family ladder that Table formats-by-scale prints',
  },
  {
    text: 'one layout moves **47.8 pp** across its naming arms at a single checkpoint',
    tables: ['keyname-08b'],
    why: 'the size of the naming axis quoted at the notation-design literature; it is the spread of that table, not a model effect',
  },
  {
    text: 'two of those arms have the same token count and still differ',
    tables: ['representation-cost', 'keyname-1b'],
    why: 'the token-budget explanation is excluded by construction in the rare/verbose pair, not by argument',
  },
  {
    text: 'which is structurally the nearest published neighbour to the notation §2.1 names',
    tables: [],
    why: 'a statement about literature proximity (ONTO: field names once, hierarchy in indentation), not about an arm measured here',
    design: true,
  },
  {
    text: 'nearest write-side neighbour reports schema-constrained agents whose output parses',
    tables: [],
    why: 'proximity to published work, not a treatment contrast in this artifact',
    design: true,
  },
  {
    text: 'format swings the score by tens of points',
    tables: [],
    why: 'a summary of the cited format-ranking literature in §1, not of an arm measured here',
    design: true,
  },
  {
    text: 'largest tier we ran',
    tables: [],
    why: 'which checkpoint was run, not what an arm did',
    design: true,
  },
  {
    text: 'the same condition measured twice',
    tables: [],
    why: 'a figure caption naming two ranges over the same tier, both drawn from tables this file checks',
    design: true,
  },
  {
    text: 'the bracketed formats grow tens of percent in tokens',
    tables: ['representation-cost'],
    why: 'token growth by format, counted with each model’s own tokenizer in that table',
  },
  {
    text: 'Key naming is the largest read-side treatment',
    tables: ['keyname-1b', 'keyname-1b-cpu', 'keyname-2b', 'formats-by-scale'],
    why: 'largest over every read-side treatment in the paper, so both the naming tables and the format tables it is larger than are named',
  },
  {
    text: 'the spread across naming arms at 1B is larger than the spread across',
    tables: ['keyname-1b', 'formats-by-scale'],
    why: 'two spreads, 86.1 pp against 23.3 pp, from two runs at the same tier; no paired claim is made',
  },
  {
    text: 'it costs more than for the arm whose labels are explicit compounds',
    tables: ['answer-protocol'],
    why: 'field-reference wording interacts with the naming arm, so the direction is stated per arm rather than as one main effect',
  },
  {
    text: 'costs at most 1.9 pp at 1B (the largest such row in Table `register`)',
    tables: ['register'],
    why: 'the largest label-decoration row in the English 1B block; the register change (full-width against ASCII) is stated separately at 3.9 pp so this bound is not read as covering it',
  },
  {
    text: 'the edge of a value the model only reads costs at most 12.5 pp',
    tables: ['stop'],
    why: 'the largest treatment contrast in the value-edge grid, reached through the answer channel',
  },
  {
    text: 'it retires earlier than the naming effect does: at 2B the punctuation contrasts are already at most 1.7 pp while the naming spread is still 33.3 pp',
    tables: ['register', 'keyname-2b'],
    why: 'two axes at the same tier from two runs: the largest 2B punctuation contrast and the 2B naming spread',
  },
  {
    text: 'by more than any label decoration in this table',
    tables: ['stop', 'register'],
    why: 'the value-edge grid against the label-decoration grid, at the same tier and language',
  },
  {
    text: 'marks at the edge of a value the model only reads move at most 12.5 pp',
    tables: ['stop'],
    why: 'the value-edge ceiling restated in §5.10, where it is set against the write-side delimiter result',
  },
  {
    text: 'a 6-gram repeats up to 88 times in one reply',
    tables: ['quoting'],
    why: 'max 6-gram repeat per cell, counted by the degeneration rule that table states',
  },
  {
    text: 'moves the score by tens of points, while punctuation that only decorates a label moves it by at most 1.9 pp',
    tables: ['quoting', 'register', 'stop'],
    why: 'the write-side delimiter range against the read-side label and value-edge ranges; three different measurements, and the sentence says they are not additive',
  },
  {
    text: 'the largest deviation from the 2-space reference is 1.7 pp at 1B in English and 2.8 pp at 2B, and 1.1 pp at both tiers in Chinese',
    tables: ['indentation'],
    why: 'margin width only: the YAML and flush-left arms are excluded from the set this sentence ranks, and §5.11 treats them separately',
  },
  {
    text: 'the largest movement anywhere in the four blocks is 5.0 pp',
    tables: ['indent-fidelity'],
    why: 'the four reading blocks of the ragged-margin experiment, each paired against its own reference arm',
  },
  {
    text: 'the largest single number in this experiment is not a model effect at all',
    tables: ['indent-fidelity'],
    why: 'the 66.7-point gap is 100 minus the reader’s own 33.3 ceiling on that block, printed in a column with no model in it',
  },
  {
    text: 'the largest checkpoint in the study is 4B',
    tables: [],
    why: 'what was run, not what an arm did',
    design: true,
  },
  {
    text: 'largest read-side claim does not rest on one serving stack',
    tables: ['keyname-1b', 'keyname-1b-cpu'],
    why: 'which claim was replayed on a second backend, and the two spreads that replay printed',
    design: true,
  },
  {
    text: 'Placeholders and counters are the single worst choice measured',
    tables: ['keyname-1b', 'keyname-2b'],
    why: 'the worst naming arm at both tiers where naming was measured; §7 states it as a rule, so both runs are named',
  },
  {
    text: 'it saves up to 18.8% of the tokens',
    tables: ['indentation'],
    why: 'the token column of the margin grid',
  },
  {
    text: 'measured swings of tens of F1 points',
    tables: [],
    why: 'what the cited SLU format literature reports, in its own metric; not a number from this artifact',
    design: true,
  },
  {
    text: 'where identical bytes moved at most 0.3 pp',
    tables: ['coherence', 'runs'],
    why: 'the run-to-run floor: byte-identical arms inside one pass, and the coherence arms collected in independent passes',
  },
  {
    text: 'contrasts smaller than it are reported as n.s.',
    tables: ['runs'],
    why: 'the jitter floor that the significance column of every grid is read against',
    design: true,
  },
  {
    text: 'the nearest neighbour to §5.5, and the reason the ladder claim is stated as per-rung',
    tables: [],
    why: 'literature proximity recorded in paper/PRIOR-ART-2026-12-01.md §2 (Research Square staged-repair preprint, posted 2026-11-05): an external document, not an arm measured here',
    design: true,
  },
  {
    text: 'the closest shipped statement of the rung semantics §5.5 assumes',
    tables: [],
    why: 'literature proximity to a live library option page, recorded in paper/PRIOR-ART-2026-12-01.md §2; no arm of this artifact is being ranked',
    design: true,
  },
  {
    text: "the closest methodological neighbour to §5.1's arm design",
    tables: [],
    why: 'literature proximity to a factorial text-to-SQL study, recorded in paper/PRIOR-ART-2026-12-01.md §5; it compares designs, not treatments measured here',
    design: true,
  },
]

/** manuscript prose with the generated table blocks and fenced code removed */
const prose = (): string => {
  const md = readFileSync('paper/paper.md', 'utf8')
  return md
    .replace(/<!-- BEGIN TABLE [\w-]+ -->[\s\S]*?<!-- END TABLE [\w-]+ -->/g, ' ')
    .replace(/^```[\s\S]*?^```/gm, ' ')
    .replace(/\n/g, ' ')
    .replace(/\s+/g, ' ')
}

const sentences = (text: string): string[] => text.split(/(?<=[.!?])\s+(?=[A-Z_`*(“'])/)

/**
 * effect sizes a table prints for a _treatment_: anything marked `pp`, plus cells under a column whose
 * header says `(pp)`. A `d7 − d1 (pp)` column is deliberately skipped: it is a depth profile inside one
 * arm, not a contrast between arms, and treating it as a treatment effect is how a bound sentence ends
 * up quoting the largest number in the file rather than the largest effect.
 */
const magnitudes = (rendered: string): number[] => {
  // only the table's own title states a treatment effect as a headline number. Notes are commentary
  // about how a number came to exist (a scorer fix, a retired probe) and reading them as effect sizes
  // would let a caveat outrank a measurement.
  const out = [...rendered.split('\n')[0].matchAll(/(\d+(?:\.\d+)?)\s*pp\b/g)].map((m) => Number(m[1]))
  let block: string[] = []
  const seen: string[][] = []
  for (const line of rendered.split('\n')) {
    const s = line.trim()
    if (s.startsWith('|') && s.endsWith('|')) block.push(s)
    else {
      if (block.length > 2) seen.push(block)
      block = []
    }
  }
  if (block.length > 2) seen.push(block)
  const cells = (line: string): string[] => line.split(/(?<!\\)\|/).slice(1, -1)
  for (const b of seen) {
    const effect = (h: string): boolean => /\(Δ?pp\)|Δ ?pp\(/.test(h) && !/\bd\d+\s*−\s*d\d+/.test(h)
    const cols = cells(b[0]).flatMap((h, i) => (effect(h) ? [i] : []))
    for (const line of b.slice(2)) {
      const cs = cells(line)
      for (const i of cols) {
        const m = /^[−+-]?\s*(\d+(?:\.\d+)?)$/.exec((cs[i] ?? '').trim())
        if (m) out.push(Number(m[1]))
      }
    }
  }
  return out
}

// rebuilding every table from the recorded runs is the slowest test in the package: under a full
// suite it needs minutes, not the default seconds (paper.test.ts carries the same allowance)
describe('comparative claims are registered and their ceilings hold', { timeout: 180_000 }, () => {
  it('every ranking sentence in the prose is registered', () => {
    const unregistered = sentences(prose())
      .filter((s) => MARKERS.test(s))
      .filter((s) => !CLAIMS.some((c) => s.includes(c.text)))
    expect(
      unregistered.map((s) => s.slice(0, 200)),
      'a sentence ranks or bounds a treatment; name the tables behind it in CLAIMS'
    ).toEqual([])
  })

  it('every registered claim is still in the manuscript', () => {
    const p = prose()
    for (const c of CLAIMS) expect(p, `the registered claim is gone: ${c.text}`).toContain(c.text)
  })

  it('a claim cites numbers that its own tables print', () => {
    return buildTables().then((tables) => {
      const named = new Map(tables.map((t) => [t.name, renderTable(t)]))
      for (const c of CLAIMS.filter((x) => !x.design)) {
        for (const table of c.tables) expect(named.has(table), `${c.text}: unknown table ${table}`).toBe(true)
        const support = c.tables.map((t) => named.get(t)!).join('\n')
        const numbers = [...c.text.matchAll(/(\d+(?:\.\d+)?)\s*(?:pp|%)/g)].map((m) => m[1]!)
        const unsourced = numbers.filter(
          (n) => !new RegExp(`(?<![\\d.])${n.replace('.', '\\.')}(?![\\d])`).test(support)
        )
        expect(unsourced, `${c.text}: ${unsourced.join(', ')} appears in no table it names`).toEqual([])
      }
    })
  })

  it('a stated ceiling is exceeded only by tables that say why', async () => {
    const tables = await buildTables()
    const maxPp = new Map(tables.map((t) => [t.name, Math.max(0, ...magnitudes(renderTable(t)))]))
    for (const c of CLAIMS.filter((x) => x.bound)) {
      const bound = c.bound!
      for (const ex of bound.excludes)
        expect(maxPp.has(ex.table), `${c.text}: unknown exclusion ${ex.table}`).toBe(true)
      for (const [name, pp] of maxPp) {
        if (bound.excludes.some((e) => e.table === name)) continue
        expect(
          pp,
          `${c.text}: ${name} prints ${pp} pp, above the stated ${bound.maxPp} pp ceiling`
        ).toBeLessThanOrEqual(bound.maxPp)
      }
    }
  })
})
