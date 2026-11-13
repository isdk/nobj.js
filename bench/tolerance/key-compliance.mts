// SPDX-License-Identifier: Apache-2.0
/**
 * Key-name compliance — the independent variable of the paper's C3 claim.
 *
 * C3 asks how little we may constrain key names while code still lands on a declared field. The
 * measurement has to happen BEFORE the parser normalises anything: `keyNames: 'normalized'` creates
 * compliance out of renames, so counting compliance after parsing counts the experiment's own
 * effect as its evidence (the failure class recorded in conformance/ISSUES.md I-15).
 *
 * Deliberate choices:
 *  - what counts as a key is the suite's own line grammar (`fieldLabelOfLine`, ISSUES I-14), not a
 *    bench-side regex. Two detectors for one concept is how I-14 happened.
 *  - decoration is its own class. The grammar says the label in `**Country**: x` IS `Country`, but the
 *    bytes the model typed are not; conflating them hides a real model behaviour (markdown-heavy
 *    output) behind "compliance is fine".
 *  - a restated key is counted twice. "The model wrote the field twice with different values" is a
 *    failure channel a per-label set would erase.
 */
import { fieldLabelOfLine } from '../../src/field-label.ts'
import { normalizeKeyName } from '../../src/key-matching.ts'

export interface KeyOccurrence {
  /** the label the grammar sees, with emphasis markers removed */
  label: string
  /** the bytes before the colon (member prefix removed): what the model actually typed */
  raw: string
  /** raw differs from label — the model wrapped the name in markdown */
  decorated: boolean
}

export type KeyClass = 'exact' | 'normalized' | 'invented'

const MEMBER_PREFIX = /^\s*(?:#+\s+|[-*]\s+|\d+[.]\s+)?/

/** The bytes the model typed for a label: the line up to its first colon, minus the member prefix. */
function labelSpan(line: string): string {
  const at = line.search(/[:：]/)
  const head = at < 0 ? line : line.slice(0, at)
  return head.replace(MEMBER_PREFIX, '').trim()
}

/** Keys from a JSON or pseudo-JSON object, in the order they appear. */
function jsonKeys(text: string): string[] {
  const trimmed = text.trim()
  const out: string[] = []
  try {
    const v = JSON.parse(trimmed)
    const walk = (x: unknown) => {
      if (Array.isArray(x)) return x.forEach(walk)
      if (x && typeof x === 'object') for (const [k, sub] of Object.entries(x)) { out.push(k); walk(sub) }
    }
    walk(v)
    return out
  } catch {
    // pseudo-JSON: `{ Country: France, "Capital": Berlin }`. Only inside braces, or prose wins.
    for (const m of trimmed.matchAll(/[{,]\s*(?:"([^"\n]{1,64})"|([^\s"',:{}[\]()]{1,64}))\s*:/g))
      out.push((m[1] ?? m[2]).trim())
    return out
  }
}

export function keyOccurrences(text: string): KeyOccurrence[] {
  const out: KeyOccurrence[] = []
  for (const line of text.split('\n')) {
    const label = fieldLabelOfLine(line)
    if (!label) continue
    const raw = labelSpan(line)
    out.push({ label, raw, decorated: raw !== label })
  }
  if (out.length) return out
  // no line-shaped key anywhere: the reply is JSON-shaped or it is prose
  return jsonKeys(text).map(label => ({ label, raw: label, decorated: false }))
}

/** Just the labels, which is what compliance is counted on. */
export const rawKeys = (text: string): string[] => keyOccurrences(text).map(o => o.label)

export interface Compliance {
  typed: number
  exact: number
  /** typed only survives because labels are normalised — a `full`-only rescue, invisible to core-0.1 */
  normalizedOnly: number
  /** matches no declared label either way */
  invented: number
  /** the model wrapped the label in markdown */
  decorated: number
  coveredLabels: number
  missedLabels: string[]
  classes: Array<{ label: string; klass: KeyClass }>
}

export function keyCompliance(gold: Record<string, string>, text: string): Compliance {
  const declared = new Set(Object.keys(gold))
  const declaredNorm = new Map<string, string>()
  for (const k of declared) declaredNorm.set(normalizeKeyName(k), k)

  const c: Compliance = { typed: 0, exact: 0, normalizedOnly: 0, invented: 0, decorated: 0, coveredLabels: 0, missedLabels: [], classes: [] }
  const covered = new Set<string>()
  for (const occ of keyOccurrences(text)) {
    c.typed++
    if (occ.decorated) c.decorated++
    if (declared.has(occ.label)) {
      c.exact++
      covered.add(occ.label)
      c.classes.push({ label: occ.label, klass: 'exact' })
      continue
    }
    const hit = declaredNorm.get(normalizeKeyName(occ.label))
    if (hit !== undefined) {
      c.normalizedOnly++
      covered.add(hit)
      c.classes.push({ label: occ.label, klass: 'normalized' })
    } else {
      c.invented++
      c.classes.push({ label: occ.label, klass: 'invented' })
    }
  }
  c.coveredLabels = covered.size
  c.missedLabels = [...declared].filter(k => !covered.has(k))
  return c
}
