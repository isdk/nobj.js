// SPDX-License-Identifier: Apache-2.0
/**
 * Mapping a field label found in text onto a schema property, and back.
 *
 * Two things live here and they are deliberately separate:
 *   - which spellings of a name count as the same field, decided by the `keyNames` forms
 *     (`case`, `separators`, `displayName` — see {@link keyNameFormsOf});
 *   - matching: building the line matcher for a known property, removing that key from a line.
 *
 * The complementary question - what counts as a label at all when the schema does not name it -
 * lives in `field-label.ts`.
 */
import {
  type NObjOptions,
  type ResolvedKeyNames,
  isSkippedProperty,
  keyNameFormsOf,
} from './options'
import {
  DECLARED_KEY_COLON_PATTERN,
  KEY_SEPARATOR_CLASS,
  MEMBER_PREFIX_PATTERN,
  SPACE_PATTERN as space,
} from './field-label'
import { itemSchemaOf, propertiesOf } from './schema-walk'

/**
 * Every form on. The exported helpers below take options-free arguments, because a caller that
 * builds a matcher by hand is not choosing a contract; it is asking for the tolerant reading.
 * The parser never uses this default - it passes the resolved forms it was given.
 */
const ALL_FORMS: ResolvedKeyNames = { case: true, separators: true, displayName: true }

/**
 * The forms for an options object: the resolved ones when the caller resolved them, otherwise the
 * profile default. One answer per options object, so no helper re-picks a default.
 */
const formsOf = (options: NObjOptions): ResolvedKeyNames =>
  (options as { keyNameForms?: ResolvedKeyNames }).keyNameForms ?? keyNameFormsOf(options)

/** Escapes a literal for use inside a regex. */
const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Quoting and emphasis characters are decoration around a name, not part of it. */
const NAME_DECORATION_PATTERN = /[*`'"“”‘’]/g

/** A lower-case run followed by an upper-case letter: camelCase writes a word boundary here. */
const CAMEL_BOUNDARY_PATTERN = /([a-z0-9])([A-Z])/g

/** Separator runs inside a name collapse to one space, once the `separators` form is on. */
const SEPARATOR_RUN_PATTERN = new RegExp(`${KEY_SEPARATOR_CLASS}+`, 'g')

/**
 * The comparison form of a name: what two labels have to reduce to in order to be one field, under
 * the forms in force. `case` folds letters and, with it, the camelCase boundary; `separators`
 * folds the written boundary between words. With both off the name reduces to itself, which is
 * what "matched byte for byte" means.
 *
 * camelCase is split only when both forms are on: a boundary written as a letter-case change is
 * invisible to a case-sensitive comparison, and `separators` alone must not turn `homeTown` into
 * `home_town`'s twin (same rule as `@isdk/json-repair`, so both channels agree).
 */
export function foldKeyLabel(name: string, forms: ResolvedKeyNames = ALL_FORMS): string {
  let out = (name ?? '').replace(NAME_DECORATION_PATTERN, ' ')
  if (forms.separators) {
    if (forms.case) out = out.replace(CAMEL_BOUNDARY_PATTERN, '$1 $2')
    out = out.replace(SEPARATOR_RUN_PATTERN, ' ').trim()
  }
  return forms.case ? out.toLowerCase() : out
}

/**
 * Normalizes a field-name label under every form: the tolerant reading, kept as a named helper
 * because callers outside this package measure key spelling with it (benchmarks, compliance).
 *
 * Owner ruling (2026-11-08): the parser must not presuppose how a model writes a field name.
 * `official_language`, `officialLanguage`, `Official language` and `OFFICIAL-LANGUAGE` are one
 * field. So: strip emphasis/quote markers, split camelCase, fold the separator runs into single
 * spaces, then case-fold.
 */
export function normalizeKeyName(name: string): string {
  return foldKeyLabel(name, ALL_FORMS)
}

/**
 * Every regex source that must read as the same field: one from the canonical key, one from the
 * declared display name (`name`) when the `displayName` form is on. The canonical key and the
 * display name are aliases, not an either/or choice - this reverses the earlier "strict
 * replacement" behaviour.
 */
export function keyPatternsOf(key: string, displayName?: string, forms: ResolvedKeyNames = ALL_FORMS): string[] {
  const out: string[] = []
  for (const label of [key, displayName]) {
    const pattern = labelPatternOf(label, forms)
    if (pattern) out.push(pattern)
  }
  return [...new Set(out)]
}

/**
 * The regex source for one label. Without `separators` the label is matched literally, spaces
 * included: a name the caller did not permit to be re-spelled keeps its own word boundary.
 */
function labelPatternOf(label: string | undefined, forms: ResolvedKeyNames): string | null {
  if (!label) return null
  if (!forms.separators) return escapeRegExp(label)
  const tokens = foldKeyLabel(label, forms).split(' ').filter(Boolean)
  if (!tokens.length) return null
  // `*`, not `+`: the boundary may also be written as nothing at all (`officiallanguage`), which is
  // the same boundary the `case` form folded away on both sides.
  return tokens.map(escapeRegExp).join(`${KEY_SEPARATOR_CLASS}*`)
}

/**
 * The display names a Schema declares, in the shape `@isdk/json-repair` calls `aliases`:
 * canonical name -> the other spellings the text may use for it. Collected across every level,
 * because the repair applies an entry only where its canonical name is declared there.
 *
 * The pseudo-JSON channel reads the same document as the line parser, so it has to be told which
 * names are declared spellings; leaving them out would make one channel know the Schema's `name`
 * keyword and the other not (ruling D14).
 */
export function displayNameAliases(
  schema: any,
  forms: ResolvedKeyNames = ALL_FORMS,
  into: Record<string, readonly string[]> = {},
  seen = new WeakSet<object>()
): Record<string, readonly string[]> {
  if (!forms.displayName || !schema || typeof schema !== 'object' || seen.has(schema)) return into
  seen.add(schema)
  for (const [key, prop] of Object.entries(propertiesOf(schema) ?? {})) {
    const name = (prop as { name?: unknown } | undefined)?.name
    if (typeof name === 'string' && name && name !== key) into[key] = [name]
  }
  const branches = [...(Array.isArray(schema.oneOf) ? schema.oneOf : []),
    ...(Array.isArray(schema.anyOf) ? schema.anyOf : []),
    ...(Array.isArray(schema.allOf) ? schema.allOf : [])]
  for (const sub of [itemSchemaOf(schema), schema.additionalProperties, ...branches])
    displayNameAliases(sub, forms, into, seen)
  for (const sub of Object.values(propertiesOf(schema) ?? {})) displayNameAliases(sub, forms, into, seen)
  return into
}

/**
 * Generates a regex to match a property key in the text.
 * Handles various prefixes (markdown headers, list markers) and colon variations.
 *
 * @param key - The property key to match.
 * @param forRemoval - If true, the regex will include trailing spaces for easier replacement.
 * @param pattern - An already-escaped regex source (from keyPatternsOf).
 * @param forms - The `keyNames` forms in force; `case` is the only one that changes the matcher,
 *                because it decides whether the comparison ignores letter case.
 */
export function getObjectKeyRegex(
  key: string,
  forRemoval: boolean = false,
  pattern?: string,
  forms: ResolvedKeyNames = ALL_FORMS
): RegExp {
  // `pattern` is an already-escaped regex source (from keyPatternsOf); it must not be re-escaped,
  // otherwise its separator token between words becomes a literal bracket sequence and never matches.
  const escapedKey = pattern ?? escapeRegExp(key)
  const prefix = `^${MEMBER_PREFIX_PATTERN}` // same member-prefix grammar as field-label.ts, not a second copy

  // Matches the key with optional bolding asterisks or quotes
  const keyPart = `([*]*)(['"]?)${escapedKey}\\2`

  // Matches optional parenthetical annotation after the key
  // Supports paired: () （） [] 【】
  const annotationPart = `(?:${space}*(?:\\([^)]*\\)|（[^）]*）|\\[[^\\]]*\\]|【[^】]*】))?`

  const endPart = DECLARED_KEY_COLON_PATTERN

  const suffix = forRemoval ? `${space}*` : ''

  // Ruling I-32: the flag follows the `case` form. It used to be unconditional, which made
  // "match the key literally" false at every tier.
  return new RegExp(prefix + keyPart + annotationPart + endPart + suffix, forms.case ? 'i' : '')
}

/** Every label the schema declares, at any depth.
 *
 * The guard for dropping a `--- yaml` wrapper (ruling D16) asks whether the field under the marker is
 * one the schema can read. "Declared" means declared anywhere in this schema: a nested document's
 * keys are declared keys too, and a wrapper is only safe to drop where the schema guarantees the text
 * under it is read correctly. `patternProperties` cannot be enumerated, so a pattern-only schema
 * declares nothing here and its markers stay text — the conservative direction.
 *
 * The folded labels are added under the same forms the parser matches with, so this guard and the
 * binding cannot answer "declared" differently for the same label.
 */
export function declaredLabelSet(
  schema: any,
  options: NObjOptions = {},
  into = new Set<string>(),
  seen = new WeakSet<object>()
): Set<string> {
  if (!schema || typeof schema !== 'object' || seen.has(schema)) return into
  seen.add(schema)
  const forms = formsOf(options)
  const folding = forms.case || forms.separators
  for (const info of propertyKeyInfos(schema, options)) {
    into.add(info.key)
    into.add(info.displayName)
    if (folding) {
      into.add(foldKeyLabel(info.key, forms))
      into.add(foldKeyLabel(info.displayName, forms))
    }
  }
  const branches = [...(Array.isArray(schema.oneOf) ? schema.oneOf : []),
    ...(Array.isArray(schema.anyOf) ? schema.anyOf : []),
    ...(Array.isArray(schema.allOf) ? schema.allOf : [])]
  for (const sub of [itemSchemaOf(schema), schema.additionalProperties, ...branches])
    declaredLabelSet(sub, options, into, seen)
  for (const sub of Object.values(propertiesOf(schema) ?? {})) declaredLabelSet(sub, options, into, seen)
  return into
}

/** Whether `label` is one of the schema's declared labels, under the `keyNames` forms in force. */
export function isDeclaredLabel(label: string, labels: Set<string>, options: NObjOptions = {}): boolean {
  if (labels.has(label)) return true
  const forms = formsOf(options)
  return (forms.case || forms.separators) && labels.has(foldKeyLabel(label, forms))
}

/**
 * One entry per declared property: canonical key, display name, accepted patterns.
 *
 * `skipSkipped` defaults to false on purpose: a *skipped* property must still be recognized as a
 * key (so its line is consumed as a field boundary instead of being absorbed into the previous
 * value), and Phase 1 then drops it. Filtering it out here made `$source` lines continuation text.
 */
export function propertyKeyInfos(schema: any, options: NObjOptions = {}, { skipSkipped = false }: { skipSkipped?: boolean } = {}): { key: string, displayName: string, patterns: string[] }[] {
  const properties = schema?.properties ?? {}
  const forms = formsOf(options)
  return Object.keys(properties)
    .filter(key => !(skipSkipped && isSkippedProperty(properties[key], options)))
    .map(key => {
      // A declared `name` is a spelling of the field only while the `displayName` form is on
      // (ruling I-32): core-0.1 keeps it for the writer, `full` reads it too. The canonical key is
      // always accepted - turning an alias on never turns the declared name off.
      const displayName = forms.displayName ? properties[key].name || key : key
      return {
        key,
        displayName,
        patterns: keyPatternsOf(key, forms.displayName ? properties[key].name : undefined, forms),
      }
    })
}

/**
 * Builds a matcher from an ALREADY-ESCAPED pattern source (from keyPatternsOf).
 * Passing a pattern into getObjectKeyRegex's `key` argument would escape the pattern itself
 * (its separator token would become literal brackets) - this is the only sanctioned entry point.
 */
export function keyPatternRegex(
  pattern: string,
  forRemoval: boolean = false,
  forms: ResolvedKeyNames = ALL_FORMS
): RegExp {
  return getObjectKeyRegex(pattern, forRemoval, pattern, forms)
}

/**
 * Returns true if the line content matches the given key.
 * Accepts a literal key, or a list of pre-built patterns from keyPatternsOf.
 */
export function isKeyMatch(
  lineContent: string,
  key: string | string[],
  forms: ResolvedKeyNames = ALL_FORMS
): boolean {
  if (Array.isArray(key)) return key.some(p => keyPatternRegex(p, false, forms).test(lineContent))
  return getObjectKeyRegex(key, false, undefined, forms).test(lineContent)
}

/** Removes the key prefix from the line content. */
export function removeKey(
  lineContent: string,
  key: string | string[],
  forms: ResolvedKeyNames = ALL_FORMS
): string {
  let out = lineContent
  for (const k of Array.isArray(key) ? key : [key]) {
    out = out.replace(Array.isArray(key) ? keyPatternRegex(k, true, forms) : getObjectKeyRegex(k, true, undefined, forms), '').trim()
  }
  return out
}
