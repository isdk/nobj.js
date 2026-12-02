// SPDX-License-Identifier: Apache-2.0
/**
 * The tolerance ladder — the independent variable of the paper's C2 claim.
 *
 * C2 asks: how far can we loosen what we ask of a model's output while code still recovers the
 * structure? Answering it needs the looseness spelled out as ORDERS, not as a bag of switches. The
 * existing ablation probe (bench/model-write/probes/reader-option-ablation.mts) turns tolerances OFF
 * one at a time from production `full`; that says which switch matters most, but it cannot say what
 * the cheapest sufficient contract is. The ladder adds them one at a time from the core contract,
 * so a rung means "this is all a producer has to respect, plus these N relaxations".
 *
 * Two things are deliberately NOT assumed:
 *  - that tolerance helps. The ablation measured core-0.1 BEATING production `full` on writer-side
 *    recall, so the ladder is scored per rung and the sign is a result (see distance.mts / score.mts).
 *  - that the ladder's top rung is production. It is asserted, in `rungIssues` and against the real
 *    parser in ladder.test.mts, because a bench describing a parser that does not ship is worse than
 *    no bench (bench/model-write/readers.mts refuses stale builds for the same reason).
 *
 * `json` and `repair` are brackets, not rungs of the format: the first is what demanding JSON would
 * cost, the last is what handing the text to a general repair tool would cost. Neither is part of
 * the NObj claim, so they are scored but never quoted as "NObj parses X%".
 */
import { OPTION_DOMAINS } from '@isdk/nobj-conformance'
import { implDeps } from '../../conformance/stamps.ts'
import { resolveOptions, type NObjOptions } from '../../src/options.ts'
import { flattenKeys, type LeafMap, type Reader } from '../model-write/readers.mts'

export type RungChannel = 'json' | 'nobj' | 'repair'

export interface Rung {
  /** stable id, used as the reader name inside the shared scorer */
  id: string
  label: string
  /** cumulative, and the ladder's self-check is that each step adds exactly one entry */
  tolerates: string[]
  /** exactly one rung is the parser that ships; the ladder's self-check pins that its options
   *  resolve to the same switches as `profile: 'full'`. `boundaries: any-field-line` (ISSUES I-11)
   *  is deliberately ABOVE it: an unsettled relaxation must not hide inside "production". */
  production?: boolean
  channel: RungChannel
  /** what gets handed to the parser; validated against the conformance suite's option contract */
  options: NObjOptions
  note: string
}

/** the contract a third-party implementation must share; everything above it is a gift */
const CORE: NObjOptions = { profile: 'core-0.1' }

function rung(id: string, label: string, tolerates: string[], options: NObjOptions, note: string, production = false): Rung {
  return { id, label, tolerates, channel: 'nobj', options, note, production }
}

const R2 = ['line channel', 'keyNames: normalized']
const R3 = [...R2, 'fences: extract']
const R4 = [...R3, 'emphasis: unwrap-lines']
const R5 = [...R4, 'pseudoJson: repair']
const R6 = [...R5, 'boundaries: any-field-line']

export const LADDER: Rung[] = [
  {
    id: 'L0', label: 'strict JSON only', tolerates: [], channel: 'json', options: {},
    note: 'what we would be demanding if we asked for JSON; no NObj involved',
  },
  rung('L1', 'core-0.1: line channel, declared labels', ['line channel'], CORE,
    'the minimal contract: declared keys, labels taken as written, text taken literally — '
    + 'except that production folds CASE here too (getObjectKeyRegex carries `i`), which is not '
    + 'what `keyNames: literal` sounds like and is not pinned by the corpus: ISSUES I-32'),
  rung('L2', '+ label format folding', R2, { ...CORE, keyNames: 'normalized' },
    '`official_language`, `officialLanguage`, `OFFICIAL-LANGUAGE` become `Official language`. '
    + 'Case is already folded at L1, so this rung buys format, not case'),
  rung('L3', '+ fences are formatting', R3, { ...CORE, keyNames: 'normalized', fences: 'extract' },
    '``` markers around or inside a value stop being content'),
  rung('L4', '+ emphasis is formatting', R4, { ...CORE, keyNames: 'normalized', fences: 'extract', emphasis: 'unwrap-lines' },
    'a whole-line `**value**` stops carrying its markers into the value'),
  rung('L5', '+ pseudo-JSON is repaired — this is production `full`', R5,
    { ...CORE, keyNames: 'normalized', fences: 'extract', emphasis: 'unwrap-lines', pseudoJson: 'repair' },
    'a model that writes half JSON is still read; this rung must behave exactly like `profile: full`', true),
  rung('L6', '+ any key-shaped line is a boundary', R6,
    { ...CORE, keyNames: 'normalized', fences: 'extract', emphasis: 'unwrap-lines', pseudoJson: 'repair', boundaries: 'any-field-line' },
    'an undeclared `Junk: x` line ends the value above it instead of joining it — measured, but NOT production (ISSUES I-11)'),
  {
    id: 'L7', label: '+ external JSON repair, bytes as-is', tolerates: [...R6, 'external json-repair'], channel: 'repair', options: {},
    note: 'outside the format claim: a general repair tool handed the raw bytes, at the release named by '
      + 'REPAIR_BRACKET. Since 0.2.0 that tool also locates JSON inside prose, so this bracket is no longer '
      + 'fence-blind; it still differs from the json_repair reader in bench/model-write/readers.mts, which '
      + 'strips fences before the tool sees them — the two numbers are NOT the same quantity). It also reads '
      + 'escapes at that library\'s own default (json5) while NObj pins `escapes: json` (ISSUES I-41, ruling '
      + 'D15), so bytes carrying a backslash are not comparable between this row and the NObj rungs — none of '
      + 'the recorded bytes in these runs carry one, which is why the row still lines up)',
  },
]

export const nobjRungs = (ladder: Rung[] = LADDER): Rung[] => ladder.filter(r => r.channel === 'nobj')

/** Switches whose effective value the ladder claims to pin per rung. */
const SWITCHES = ['emptyValue', 'fillMissing', 'keyNames', 'boundaries', 'fences', 'emphasis', 'pseudoJson'] as const

/** Definition-level defects, so `collect.mts` can refuse to run a broken instrument. */
export function rungIssues(ladder: Rung[] = LADDER): string[] {
  const issues: string[] = []
  const ids = new Set<string>()
  for (const r of ladder) {
    if (ids.has(r.id)) issues.push(`duplicate rung id ${r.id}`)
    ids.add(r.id)
    for (const [k, v] of Object.entries(r.options)) {
      if (!(k in OPTION_DOMAINS)) issues.push(`${r.id}: option ${k} is not part of the suite's option contract`)
      else if (k !== 'skipDirectives' && !(OPTION_DOMAINS[k] as unknown[]).includes(v))
        issues.push(`${r.id}: ${k}=${JSON.stringify(v)} is outside ${JSON.stringify(OPTION_DOMAINS[k])}`)
    }
  }
  if (ladder[0]?.channel !== 'json') issues.push('the ladder must start at strict JSON')
  if (ladder.at(-1)?.channel !== 'repair') issues.push('the ladder must end at the external-repair bracket')

  const nobj = nobjRungs(ladder)
  for (let i = 1; i < nobj.length; i++) {
    const lost = nobj[i - 1].tolerates.filter(t => !nobj[i].tolerates.includes(t))
    const added = nobj[i].tolerates.filter(t => !nobj[i - 1].tolerates.includes(t))
    if (lost.length) issues.push(`${nobj[i].id} loses tolerances: ${lost.join(', ')}`)
    if (added.length !== 1) issues.push(`${nobj[i].id} changes ${added.length} tolerances, expected exactly 1`)
  }

  // the rung claimed to be production must BE production, or the bench measures a parser nobody ships
  const marked = nobj.filter(r => r.production)
  if (marked.length !== 1) issues.push(`exactly one rung must be marked production, found ${marked.length}`)
  const top = marked[0]
  if (top) {
    const mine = resolveOptions(top.options)
    const shipped = resolveOptions({ profile: 'full' })
    for (const s of SWITCHES)
      if (mine[s] !== shipped[s]) issues.push(`${top.id} resolves ${s}=${String(mine[s])}, production resolves ${s}=${String(shipped[s])}`)
  }
  issues.push(...repairBracketIssues())
  return issues
}

/**
 * The bracket above the ladder is a named tool at a named version, not a mood (ISSUES I-40).
 *
 * It is scored but never quoted as "NObj parses X%", so it is tempting to let it mean whatever the
 * installed library happens to do. That is how a table quietly changes: `@isdk/json-repair@0.2.0`
 * turned locating-on-by-default into part of "hand the bytes to a general repair tool", which is a
 * different quantity from the one written on 2026-11-29. So the release the bracket was written
 * against is recorded here, and the instrument refuses to run until the notes are re-read.
 */
export const REPAIR_BRACKET = {
  name: '@isdk/json-repair',
  /** the release whose defaults this bracket describes; a patch is fine, another minor is a new meaning */
  pinned: '0.2.0',
  /** deliberately empty — the tool is measured at its own defaults, which is exactly why the version has to be pinned */
  options: {},
} as const

/** Why the bracket cannot be quoted, in the words a gate prints. */
export function repairBracketIssues(
  installed: string | undefined = implDeps()[REPAIR_BRACKET.name]
): string[] {
  if (!installed)
    return [`${REPAIR_BRACKET.name} is not installed, so the repair bracket measures nothing`]
  const [got, want] = [installed.split('+')[0].split('.'), REPAIR_BRACKET.pinned.split('.')]
  if (got[0] !== want[0] || got[1] !== want[1])
    return [
      `the repair bracket describes ${REPAIR_BRACKET.name}@${REPAIR_BRACKET.pinned}, the tree holds ${installed}: `
      + 'a dependency moves its defaults between minors (0.2.0 turned locating on), so the rung notes '
      + 'and any quoted number have to be re-read before this ladder runs',
    ]
  return []
}

export type Parse = (text: string, schema: unknown, options: NObjOptions) => Promise<unknown>

let mod: unknown
async function externalRepair(text: string): Promise<unknown> {
  if (!mod) mod = await import('@isdk/json-repair')
  const m: any = mod
  const fn = m.jsonRepair ?? m.default?.jsonRepair ?? m.default
  if (typeof fn !== 'function') throw new Error(`@isdk/json-repair exports no repair function (got ${Object.keys(m).join(',')})`)
  return fn(text, {}, REPAIR_BRACKET.options)
}

/** One rung, one text, one leaf map — or null when this rung cannot read the row at all. */
export async function parseAt(rung: Rung, text: string, schema: unknown, parse: Parse): Promise<LeafMap | null> {
  if (rung.channel === 'json') {
    try {
      const map = flattenKeys(JSON.parse(text.trim()))
      return Object.keys(map).length ? map : null
    } catch {
      return null
    }
  }
  if (rung.channel === 'repair') {
    try {
      const v = await externalRepair(text)
      const map = flattenKeys(typeof v === 'string' ? JSON.parse(v) : v)
      return Object.keys(map).length ? map : null
    } catch {
      return null
    }
  }
  const v = await parse(text, schema, rung.options)
  if (v === null || typeof v !== 'object') return null
  const map = flattenKeys(v)
  return Object.keys(map).length ? map : null
}

/** The ladder as readers for the shared writer scorer (bench/model-write/field-score.mts). */
export function ladderReaders(parse: Parse): Reader[] {
  return LADDER.map(r => ({
    name: r.id,
    read: async (text: string, ctx) => {
      const map = await parseAt(r, text, ctx.schema, parse)
      return map ? { map } : { map: null, error: `${r.id} produced no fields` }
    },
  }))
}
