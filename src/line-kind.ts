// SPDX-License-Identifier: Apache-2.0
/**
 * What kind of line this is — one classification, made before the parser commits to anything.
 *
 * The parser used to ask the same question five times, in five ways: a line carrying only `---`
 * ended a block in one place, separated array items in another, was glued into a value in a third,
 * and counted as "not a key" in the inference gate. Same bytes, four answers, and one of them lost
 * text outright. Ruling D16 (`criteria/OPEN-QUESTIONS.md` in `@isdk/nobj-paper`) settles the identity
 * once, lexically:
 *
 *   - `key`          a line shaped like a field (the D11 grammar in `field-label.ts`)
 *   - `item`         a line that starts with a list marker (`-`, `*`, `1.`)
 *   - `marker`       a whole line that is document furniture: a rule (`---`, `***`, `___`, `- - -`),
 *                    a document end (`...`), or a rule with a format name after it (`--- yaml`)
 *   - `continuation` everything else: prose, and part of whatever value is being read
 *
 * What a profile *does* with a marker is a different question and is not decided here: `full` skips
 * the line and reports it, `core-0.1` keeps the bytes (ruling D9/D13/D15's line — a minimal
 * implementation does no markdown hygiene). The kind is therefore profile-independent, and so is the
 * order the tests below: rule, item, key, prose. The one permission the `key` answer consults is the
 * `separators` form, because that is the form that decides how a word boundary may be written
 * (ruling D19) — the tier name is never part of the answer.
 *
 * A tagged rule (`--- yaml`) is only furniture when it introduces something readable: the tag must
 * name a format whose text is `key: value` shaped, and the line under it must be a field line. The
 * third condition — that the field's label is one the **schema declares** — needs the schema, so it
 * lives with the parser, not here: dropping a wrapper is only a promise where the schema guarantees
 * the wrapped text is read correctly.
 */
import { lineLooksLikeField } from './field-label'

/** What a line is, before any schema is consulted. */
export type LineKind = 'key' | 'item' | 'marker' | 'continuation'

/** A whole line of repeated rule characters: `---`, `***`, `___`, `- - -`, `* * *`. */
const RULE_LINE = /^([-*_])(?:\s*\1){2,}\s*$/

/** A YAML document end: `...` (three dots or more). */
const DOC_END = /^\.{3,}$/

/** A rule line with one word after it: `--- yaml`, `*** json`. */
const TAGGED_RULE = /^([-*_])(?:\s*\1){2,}[ \t]+([A-Za-z][A-Za-z0-9+_-]*)$/

/**
 * The format names that may follow a rule line. Closed on purpose: the word after the rule has to
 * name a format whose body NObj can read as fields, so `--- 以下是正文` or `--- python` stays text.
 * `json` is listed because a fenced/labeled wrapper is one shape regardless of channel; the bracketed
 * body itself is handled by the pseudo-JSON rung (`pseudoJson` / `locate`), not by this line rule.
 */
export const DOC_MARKER_TAGS = ['yaml', 'yml', 'json', 'ini', 'toml'] as const
export type DocMarkerTag = (typeof DOC_MARKER_TAGS)[number]

/** The closed-list tag after a rule line, or null when the line is not a tagged rule. */
export function markerTagOf(lineContent: string): DocMarkerTag | null {
  const m = TAGGED_RULE.exec(lineContent)
  if (!m) return null
  const tag = m[2].toLowerCase()
  return (DOC_MARKER_TAGS as readonly string[]).includes(tag) ? (tag as DocMarkerTag) : null
}

/**
 * Does the line carry a list marker? `[-*]` plus whitespace, so `**key**:` is emphasis, not a bullet.
 *
 * This is the marker that makes a line a member of a list rather than a field: `core-0.1` reads such
 * a line as a member (ruling D8) and never as a discovered key, while a line whose label is merely
 * emphasized is key-shaped on every tier (D11: label emphasis is grammar). Numbered (`1. `) and
 * heading (`## `) prefixes are not included here — the two implementations have never been asked, and
 * no corpus case pins them at the object level.
 */
export function hasListMarker(lineContent: string): boolean {
  return /^[-*]\s/.test(lineContent)
}

/** Is this line document furniture — a rule, a document end, or a tagged rule? */
export function isDocMarkerLine(lineContent: string): boolean {
  return RULE_LINE.test(lineContent) || DOC_END.test(lineContent) || markerTagOf(lineContent) !== null
}

/**
 * The line's kind. `next` is the following line (or null at the end of the text): a tagged rule is
 * furniture only when a field line follows it. Anything else — including a rule with trailing text,
 * which in markdown is a setext heading underline — is content.
 *
 * @param separators - the `separators` form in force, passed to the label grammar (D19).
 */
export function classifyLine(content: string, next: string | null, separators: boolean = false): LineKind {
  if (markerTagOf(content) !== null) return next !== null && lineLooksLikeField(next, separators) ? 'marker' : 'continuation'
  if (isDocMarkerLine(content)) return 'marker'
  if (/^([-*]|\d+\.)\s/.test(content)) return 'item'
  if (lineLooksLikeField(content, separators)) return 'key'
  return 'continuation'
}
