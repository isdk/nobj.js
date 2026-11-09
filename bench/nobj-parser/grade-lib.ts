// SPDX-License-Identifier: Apache-2.0
/**
 * The single writer-side scorer. `grade.ts` (the report) and `switch-ablation.ts` (option ablation)
 * both call this, so a number cannot mean one thing in one script and another thing in another -
 * the failure class we have been recording all along (two implementations of the same check drifting).
 *
 * Field level, judge-free:
 *   hit      field found (by normalized key) and its value literally equals gold
 *   sem      value is equivalent under the shared `isCorrect` (forgives `no` -> `false`)
 *   byValue  value recovered under a RENAMED field (a reader that keys on values could still find it)
 *   wrong    field found, value differs (silent coercion and swallowed values land here)
 *   missing  field not found
 *   rowfail  reader returned no value map at all
 *   extra    fields the reader invented that are not in gold
 */
import { isCorrect } from '../nobj-stringify/score.ts'
import type { Reader } from './readers.ts'

export interface Row {
  raw?: string
  gold?: Record<string, string>
  corpus?: string
  arm?: string
  task?: string
}

export interface Cell {
  /** `corpus|arm` */
  cell: string
  reader: string
  fields: number
  hit: number
  sem: number
  byValue: number
  wrong: number
  missing: number
  extra: number
  rows: number
  rowfail: number
  /** per (row, gold field) hit, for paired tests */
  hitVector: boolean[]
}

export interface Miss {
  cell: string
  reader: string
  key: string
  want: string
  got: string | undefined
  task?: string
}

export interface GradeResult {
  cells: Map<string, Cell>
  /** per `corpus|arm`: whether the gold text appeared anywhere in the raw model output */
  rawPresence: Map<string, boolean[]>
  misses: Miss[]
}

/** The model is never promised a key spelling, so field identity is normalized. */
export const keyNorm = (k: string) => k.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]/g, '')
export const norm = (s: string) => s.replace(/^["'`]|["'`]$/g, '').trim().toLowerCase().replace(/\s+/g, ' ')
export const litEq = (a: string, b: string) => norm(a) === norm(b)
export const rawPresenceGold = (gold: string, text: string): boolean => {
  const g = String(gold).trim()
  return !!g && (text.includes(g) || text.toLowerCase().includes(g.toLowerCase()))
}

export async function gradeRows(
  rows: Row[],
  readers: Reader[],
  { keyexact = false }: { keyexact?: boolean } = {},
): Promise<GradeResult> {
  const kmatch = (goldKey: string, readKey: string) =>
    keyexact ? goldKey === readKey : keyNorm(goldKey) === keyNorm(readKey)

  const cells = new Map<string, Cell>()
  const rawPresence = new Map<string, boolean[]>()
  const misses: Miss[] = []

  for (const r of rows) {
    const gold: Record<string, string> = r.gold ?? {}
    const keys = Object.keys(gold)
    const cellId = `${r.corpus}|${r.arm}`

    const rv = rawPresence.get(cellId) ?? []
    for (const k of keys) rv.push(rawPresenceGold(gold[k], r.raw ?? ''))
    rawPresence.set(cellId, rv)

    // The caller always holds this contract in production (the prompt printed these labels);
    // schema-less readers are diagnostic only.
    const ctx = { schema: { type: 'object', properties: Object.fromEntries(keys.map(k => [k, { type: 'string' }])) } }

    for (const reader of readers) {
      const id = `${cellId}|${reader.name}`
      const c: Cell = cells.get(id) ?? {
        cell: cellId, reader: reader.name, fields: 0, hit: 0, sem: 0, byValue: 0,
        wrong: 0, missing: 0, extra: 0, rows: 0, rowfail: 0, hitVector: [],
      }
      const res = await reader.read(r.raw ?? '', ctx)
      c.rows++
      if (!res.map) {
        c.rowfail++
        for (const k of keys) c.hitVector.push(false)
      } else {
        const rkeys = Object.keys(res.map)
        const picked: Record<string, string> = {}
        for (const gk of keys) {
          const hitKey = rkeys.find(rk => kmatch(gk, rk))
          if (hitKey !== undefined) picked[gk] = res.map[hitKey]
        }
        for (const rk of rkeys) if (!keys.some(gk => kmatch(gk, rk))) c.extra++
        const used = new Set<string>()
        for (const k of keys) {
          if (picked[k] !== undefined) continue
          const rk = rkeys.find(x => !used.has(x) && litEq(gold[k], res.map![x]))
          if (rk) { used.add(rk); c.byValue++ }
        }
        for (const k of keys) {
          const got = picked[k]
          if (got === undefined) { c.missing++; c.hitVector.push(false); misses.push({ cell: cellId, reader: reader.name, key: k, want: gold[k], got: undefined, task: r.task }) }
          else if (litEq(gold[k], got)) { c.hit++; c.hitVector.push(true); if (isCorrect(gold[k], got)) c.sem++ }
          else { c.wrong++; c.hitVector.push(false); if (isCorrect(gold[k], got)) c.sem++; misses.push({ cell: cellId, reader: reader.name, key: k, want: gold[k], got, task: r.task }) }
        }
      }
      c.fields += keys.length
      cells.set(id, c)
    }
  }

  return { cells, rawPresence, misses }
}

export const cellId = (c: { cell: string; reader: string }) => `${c.cell}|${c.reader}`
export const recallPct = (c: Cell) => (c.fields ? (100 * c.hit) / c.fields : 0)
export const sumRecall = (cells: Iterable<Cell>) =>
  Math.round([...cells].reduce((s, c) => s + recallPct(c), 0) * 10) / 10
