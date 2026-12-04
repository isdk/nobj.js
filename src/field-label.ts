// SPDX-License-Identifier: Apache-2.0
/**
 * What counts as a key: ruling D11 in `criteria/OPEN-QUESTIONS.md` of `@isdk/nobj-paper`, with the
 * declared-key set of D10.
 *
 * Two independently written implementations diverged on `Official language: Italian`: the reference
 * parser rejected it (its key body forbade spaces), the Python one accepted it. The spec never said
 * what a key is, so "is this line a field or more prose?" was decided per implementation.
 *
 * The rule (owner's wording, in code):
 *   - the key starts the line (after optional indent and an NObj member prefix);
 *   - before the colon there is a label, not a space and not punctuation: a letter/digit (any script)
 *     then letters/digits/`_`/`-`, with at most two internal word boundaries (multi-word display names
 *     like `Official language` are keys, prose sentences are not);
 *   - the colon is followed by at least one space and content, or ends the line (empty value);
 *   - a pure number (`14`, `3.14`) is never a key, and a candidate containing `://` is not a key.
 *
 * Measured on real model replies (`bench/model-write/probes/field-label-detectors.py`, 2076 lines):
 * recall 87.3% vs 51.9%
 * for the old no-space grammar, and 0 prose misfires over the 205 lines of the conformance corpus.
 *
 * Two colon shapes on purpose, and they are NOT the same question:
 *   - `DECLARED_KEY_COLON_PATTERN` is used when the key is already known from the schema: nothing is guessed, the
 *     only thing at stake is where the closing emphasis marker sits (`**Theme:** value` and
 *     `**Theme**: value` are both fine). Consequence, pinned as conformance cases `fl-002`/`fl-003`:
 *     `Capital:Berlin` and `Capital : Berlin` still bind to a declared `Capital`.
 *   - `DISCOVERED_KEY_COLON_PATTERN` is used to DISCOVER a key that the schema does not declare. There the
 *     spacing rule is what separates a field from prose, so it is strict: an ASCII colon needs a
 *     space before the value, the full-width colon needs none (Chinese is written `首都：柏林`).
 *     Whether an undeclared key is retained at all is decided by the schema and by the
 *     `boundaries` / `additionalProperties` options, not here.
 */

/** A single horizontal whitespace character in a text line (indent, separation). */
export const SPACE_PATTERN = '[ \t]';
const space = SPACE_PATTERN;

/**
 * The characters that count as a word separator inside a field name: `official_language`,
 * `Official-Language`, `official language` are one name when the `separators` form is on.
 *
 * Declared once because three readers have to agree on it — the folding that splits a label into
 * tokens, the pattern that joins them again, and the pseudo-JSON channel, which is handed this
 * very set rather than the repair library's own default. Two lists that drift are a contract that
 * drifts (ruling I-32).
 *
 * Not in the set: `.`, which is content (`area.km2` is not `area km2`), and newlines, which end the
 * line a key lives on. camelCase is absent for a different reason: it writes the boundary as a
 * letter-case change, and only the `case` form can see it.
 */
export const KEY_SEPARATORS: readonly string[] = [' ', '\t', '_', '-', '–', '—']

/** Characters with a special meaning inside a regex character class. */
const CLASS_ESCAPE_PATTERN = /[\\\]^-]/g

/** Control characters spelled the way a regex reads them, so a pattern stays readable. */
const CLASS_CONTROL_ESCAPES: Record<string, string> = { '\t': '\\t', '\n': '\\n', '\r': '\\r' }

/** `KEY_SEPARATORS` as a regex character class, escaped once for reuse. */
export const KEY_SEPARATOR_CLASS = `[${KEY_SEPARATORS
  .map((c) => CLASS_CONTROL_ESCAPES[c] ?? c.replace(CLASS_ESCAPE_PATTERN, '\\$&'))
  .join('')}]`

/** Regex back-reference to the closing emphasis marker opened by `([*]*)` in a key pattern. */
const EMPHASIS_CLOSING_BACKREF = '\\1';

/** Colon forms accepted when the key is already known (emphasis marker placement only). */
export const DECLARED_KEY_COLON_PATTERN = `(?:${EMPHASIS_CLOSING_BACKREF}${space}*[:：]|${space}*[:：]${space}*${EMPHASIS_CLOSING_BACKREF}|[:：])`;

/**
 * Colon shape required to DISCOVER a key. The label sits on the colon. After an ASCII colon a space
 * is required before the value; the full-width colon needs none. A matcher must never eat the first
 * character of the value, hence the forms end at the colon plus its trailing space.
 */
export const DISCOVERED_KEY_COLON_PATTERN =
  `(?:${EMPHASIS_CLOSING_BACKREF}:${space}+|${EMPHASIS_CLOSING_BACKREF}:${space}*$|${EMPHASIS_CLOSING_BACKREF}：${space}*|${EMPHASIS_CLOSING_BACKREF}：${space}*$)`;

// `$` is allowed at the start so contract directives (`$source`) are keys like any other label.
const LABEL_WORD_PATTERN = '[\\p{L}\\p{N}$][\\p{L}\\p{N}_\\-]{0,58}';

/**
 * The label grammar: 1-3 words. How the boundary between two words may be **written** is the
 * `separators` form's question, so the grammar takes the form instead of hard-coding an answer
 * (ruling D19, closing the case where one tier answered "is this line a field?" twice: the
 * declared-key matcher folded `Official  language` while this grammar refused it, so an undeclared
 * doubled space was silently glued onto the value above it).
 *
 * - form off (the `core-0.1` default): exactly one ASCII space — byte-predictable for a minimal
 *   implementation, and what the second implementation `nobj-py` implements;
 * - form on: one or more `KEY_SEPARATORS` characters, so `Official  language`, `Official\tlanguage`
 *   and `Official–language` are labels here exactly as they are labels to the declared-key matcher
 *   (`keyPatternsOf`, which joins the same words with the same character class).
 *
 * Neither way accepts `.`, a non-breaking space or an ideographic space: {@link KEY_SEPARATORS} is a
 * closed list, and widening it is a claim about bytes that has to be measured (0 of the 155,403
 * recorded model-reply lines contain one), not inherited from `\s`.
 */
export function fieldLabelPattern(separators: boolean = false): string {
  const boundary = separators ? `${KEY_SEPARATOR_CLASS}+` : ' '
  return `${LABEL_WORD_PATTERN}(?:${boundary}${LABEL_WORD_PATTERN}){0,2}`;
}

/** The label grammar with the `separators` form off: 1-3 words joined by a single space. */
export const FIELD_LABEL_PATTERN = fieldLabelPattern(false);
/** NObj/Markdown member prefixes a key may sit behind: `## `, `- `, `* `, `1. `. */
export const MEMBER_PREFIX_PATTERN = `${space}*(?:#+${space}+|[\\-*]${space}+|\\d+[.]${space}+)?`;
/** Parenthetical annotation tolerated after a label: `(city)`, `（城市）`, `[x]`, `【x】`. */
export const KEY_ANNOTATION_PATTERN =
  `(?:${space}*(?:\\([^)]*\\)|（[^）]*）|\\[[^\\]]*\\]|【[^】]*】))?`;
// A label of nothing but digits is not a name (ruling D11, supplemented 2026-12-03): measured on
// 17,940 recorded model-reply lines, 98 key-shaped lines carry an all-digit label and none of them is
// a gold field of that row (`78: 78` echo output, fenced scoring tables). `properties` may still name
// a numeric key, because that is matching by name, not guessing.
const NUMERIC_ONLY_LABEL = /^[\d.,]+$/;

/** Is a candidate label nothing but digits (`14`, `3.14`, `12,5`)? Such a label is never a key name. */
export function isNumericLabel(label: string): boolean {
  return NUMERIC_ONLY_LABEL.test(label);
}

/** The longest label accepted as a key name. Longer text is prose, not a name. */
export const MAX_FIELD_LABEL_LENGTH = 64;

/**
 * The key of a key-shaped line, or null when the line is not key-shaped.
 *
 * @param separators - whether the written word boundary is free (the `separators` form); see
 *                     {@link fieldLabelPattern}. `false` is the core grammar.
 */
export function fieldLabelOfLine(
  lineContent: string,
  maxKeyLength: number = MAX_FIELD_LABEL_LENGTH,
  separators: boolean = false,
): string | null {
  const rx = new RegExp(
    `^${space}*${MEMBER_PREFIX_PATTERN}[*]*['"]?(${fieldLabelPattern(separators)})['"]?[*]*` +
    `${KEY_ANNOTATION_PATTERN}` +
    `(?::${space}+(?=\\S)|:${space}*$|：${space}*(?=\\S)|：${space}*$)`, 'iu');
  const m = rx.exec(lineContent);
  if (!m) return null;
  const key = m[1].trim();
  if (!key || key.length > maxKeyLength || isNumericLabel(key) || key.includes('://')) return null;
  return key;
}

/** True when the line reads as a field (see {@link fieldLabelOfLine}). */
export function lineLooksLikeField(lineContent: string, separators: boolean = false): boolean {
  return fieldLabelOfLine(lineContent, MAX_FIELD_LABEL_LENGTH, separators) !== null;
}

/**
 * Regex matching ANY key-shaped line, used to discover undeclared keys
 * (`additionalProperties`, boundary detection). See {@link DISCOVERED_KEY_COLON_PATTERN} for why this colon
 * rule is stricter than the one used for declared keys.
 *
 * @param forRemoval - if true, includes trailing spaces so the match can be removed.
 * @param separators - the `separators` form in force (see {@link fieldLabelPattern}). Discovery and
 *                     line identity must use the same grammar, or the two answer "is this a field?"
 *                     differently for one tier (ruling D19).
 */
export function getGenericKeyRegex(forRemoval: boolean = false, separators: boolean = false): RegExp {
  const prefix = `^${space}*${MEMBER_PREFIX_PATTERN}`;
  const keyPart = `([*]*)(['"]?)(${fieldLabelPattern(separators)})\\2`;
  // The colon must be followed by content (or end the line): that is what separates a field
  // label from a colon inside prose (`see the note: it says ...` still reads as prose here,
  // because the label would have to be <= 3 words).
  const endPart = DISCOVERED_KEY_COLON_PATTERN;
  const suffix = forRemoval ? `${space}*` : '';
  return new RegExp(prefix + keyPart + KEY_ANNOTATION_PATTERN + endPart + suffix, 'iu');
}
