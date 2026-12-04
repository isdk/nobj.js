// SPDX-License-Identifier: Apache-2.0
/**
 * What the reader does with a declared key written at an indent that is not its level's (I-38,
 * ruling D20).
 *
 * What is fixed, and stated here so the parser and this file cannot drift into two rules:
 * an indent unit is **one character** (a tab is one unit), the indent of a level is the indent of its
 * first key site, and a value ends at the next key-shaped line **at that same indent** (ruling D17).
 * A declared key is not exempt from the indent test — being named by the Schema buys a field, not a
 * waiver. So a sibling written one space off is continuation text of the value above it, and a scalar
 * value throws those bytes away: a field disappears in silence.
 *
 * `correctKeyIndent` (`full`, default off) is the one tolerance built on that rule: it re-adopts such
 * a line as the field the Schema declares. Because a deeper line under a string genuinely *is* its
 * continuation, the rescue is guarded, and the line is reported whether or not it was rescued.
 */
import { isSkippedProperty, type ResolvedNObjOptions } from './options'
import { childSchemaOf, declaredTypes } from './schema-walk'
import { hasListMarker } from './line-kind'

/** Where a key was found: the line it sits on, and the text its label matched. */
export interface KeyLocation {
  key: string
  displayName: string
  pattern?: string
  lineIndex: number
  matchedStr: string
  propSchema: any
}

/** A declared key whose line is not at the level's indent, waiting to be judged (I-38). */
export interface RaggedKey {
  key: string
  displayName: string
  pattern: string
  lineIndex: number
}

/** Only these three facts about a line matter to the judgement. */
type LineShape = { index: number; indent: number; content: string }

/**
 * Judge every ragged declared key of one object level: report it, and where safe, re-adopt it.
 *
 * - A line carrying a list marker belongs to a list, not to this object (ruling D8). The list layer
 *   reports such a line itself; re-adopting it here would overwrite the item above with the item
 *   below, trading a lost field for a wrong one.
 * - A host the Schema makes `object`/`array` keeps its deeper lines: that is how nesting works, not a
 *   mistake, and reporting it would say "ragged" on every nested document.
 * - Any other host can legitimately carry the line as content, so the line is re-adopted only when the
 *   key has no other home: if the same key also sits at the level's indent, the text already placed
 *   it, and cutting the string in half to rescue the copy would destroy content to gain nothing.
 * - A key the Schema does not declare never reaches this file, and a name declared one level up is
 *   not pulled across the level: the level boundary is not negotiable.
 *
 * Where a ragged line and a correctly indented line both name the same key and both are adopted, text
 * order decides, as it does for any two duplicate keys: the later one wins.
 */
export function adoptRaggedKeys(
  raggedKeys: RaggedKey[],
  keyLocations: KeyLocation[],
  lines: LineShape[],
  levelSchema: any,
  properties: Record<string, any>,
  levelIndent: number,
  options: ResolvedNObjOptions,
): void {
  if (raggedKeys.length === 0) return
  for (const cand of raggedKeys.sort((a, b) => a.lineIndex - b.lineIndex)) {
    const line = lines[cand.lineIndex]
    if (hasListMarker(line.content)) continue
    // The value that would otherwise swallow the line: the nearest key above it.
    let host: KeyLocation | null = null
    for (const loc of keyLocations) if (loc.lineIndex < cand.lineIndex) host = loc
    if (!host) continue
    const hostTypes = declaredTypes(host.propSchema ?? childSchemaOf(levelSchema, host.key))
    if (hostTypes.some(t => t === 'object' || t === 'array')) continue
    // A host with no declared type is unknown content, so it is treated like a string: only a key with
    // no other home is worth re-adopting.
    const mustBeAlone = hostTypes.length === 0 || hostTypes.includes('string')
    const duplicate = mustBeAlone && keyLocations.some(loc => loc.key === cand.key)
    const fixed = options.correctKeyIndent && !duplicate
    options.onDiagnostic?.({
      code: 'indent_mismatch',
      what: 'key',
      key: cand.key,
      line: line.index + 1,
      indent: line.indent,
      expectedIndent: levelIndent,
      fixed,
      // `switch_off` and `duplicate` are different answers to the same line: a caller that asked for
      // the tolerance deserves to know which one it got.
      why: fixed ? 'fixed' : options.correctKeyIndent ? 'duplicate' : 'switch_off',
    })
    if (!fixed) continue
    keyLocations.push({
      key: cand.key,
      displayName: cand.displayName,
      pattern: cand.pattern,
      lineIndex: cand.lineIndex,
      matchedStr: line.content,
      propSchema: isSkippedProperty(properties[cand.key], options) ? null : properties[cand.key],
    })
    keyLocations.sort((a, b) => a.lineIndex - b.lineIndex)
  }
}
