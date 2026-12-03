// SPDX-License-Identifier: Apache-2.0
/**
 * Mapping a field label found in text onto a schema property, and back.
 *
 * Two things live here and they are deliberately separate:
 *   - normalization: which spellings of a name count as the same field
 *     (`official_language`, `officialLanguage`, `Official language`);
 *   - matching: building the line matcher for a known property, removing that key from a line.
 *
 * The complementary question - what counts as a label at all when the schema does not name it -
 * lives in `field-label.ts`.
 */
import { type NObjOptions, isSkippedProperty, keyNameMatchMode } from './options'
import { DECLARED_KEY_COLON_PATTERN, MEMBER_PREFIX_PATTERN, SPACE_PATTERN as space } from './field-label'
import { itemSchemaOf, propertiesOf } from './schema-walk'

/**
 * Every label the schema declares, at any depth.
 *
 * The guard for dropping a `--- yaml` wrapper (ruling D16) asks whether the field under the marker is
 * one the schema can read. "Declared" means declared anywhere in this schema: a nested document's
 * keys are declared keys too, and a wrapper is only safe to drop where the schema guarantees the text
 * under it is read correctly. `patternProperties` cannot be enumerated, so a pattern-only schema
 * declares nothing here and its markers stay text — the conservative direction.
 */
export function declaredLabelSet(
  schema: any,
  options: NObjOptions = {},
  into = new Set<string>(),
  seen = new WeakSet<object>()
): Set<string> {
  if (!schema || typeof schema !== 'object' || seen.has(schema)) return into
  seen.add(schema)
  const normalized = keyNameMatchMode(options) === 'normalized'
  for (const info of propertyKeyInfos(schema, options)) {
    into.add(info.key)
    into.add(info.displayName)
    if (normalized) {
      into.add(normalizeKeyName(info.key))
      into.add(normalizeKeyName(info.displayName))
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

/** Whether `label` is one of the schema's declared labels, under the profile's name-matching mode. */
export function isDeclaredLabel(label: string, labels: Set<string>, options: NObjOptions = {}): boolean {
  if (labels.has(label)) return true
  return keyNameMatchMode(options) === 'normalized' && labels.has(normalizeKeyName(label))
}

/**
 * Generates a regex to match a property key in the text.
 * Handles various prefixes (markdown headers, list markers) and colon variations.
 *
 * @param key - The property key to match.
 * @param forRemoval - If true, the regex will include trailing spaces for easier replacement.
 */
export function getObjectKeyRegex(key: string, forRemoval: boolean = false, pattern?: string): RegExp {
  // `pattern` is an already-escaped regex source (from keyPatternsOf); it must not be re-escaped,
  // otherwise its [\s_-]* token separator becomes a literal bracket sequence and never matches.
  const escapedKey = pattern ?? key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const prefix = `^${MEMBER_PREFIX_PATTERN}`; // same member-prefix grammar as field-label.ts, not a second copy

  // Matches the key with optional bolding asterisks or quotes
  const keyPart = `([*]*)(['"]?)${escapedKey}\\2`;

  // Matches optional parenthetical annotation after the key
  // Supports paired: () （） [] 【】
  const annotationPart = `(?:${space}*(?:\\([^)]*\\)|（[^）]*）|\\[[^\\]]*\\]|【[^】]*】))?`;

  const endPart = DECLARED_KEY_COLON_PATTERN;

  const suffix = forRemoval ? `${space}*` : '';

  return new RegExp(prefix + keyPart + annotationPart + endPart + suffix, 'i');
}

/**
 * Normalizes a field-name label for tolerant matching.
 *
 * Owner ruling (2026-11-08): the parser must not presuppose how a model writes a field name.
 * `official_language`, `officialLanguage`, `Official language`, `Official  language` and
 * `OFFICIAL-LANGUAGE` are one field. So: strip emphasis/quote markers, split camelCase, fold
 * underscore / hyphen / whitespace runs into single spaces, then case-fold.
 */
export function normalizeKeyName(name: string): string {
  return (name ?? '')
    .replace(/[*`'"“”‘’]/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_\-–—\t ]+/g, ' ')
    .trim()
    .toLowerCase();
}

/** Separator allowed between the tokens of one field name (`official` ~ `language`). */
const KEY_TOKEN_SEPARATOR_PATTERN = '[\\s_\\-]*';

/**
 * Every regex source that must read as the same field: one from the canonical key, one from the
 * declared display name (`name`). The canonical key and the display name are aliases, not an
 * either/or choice - this reverses the earlier "strict replacement" behaviour.
 */
export function keyPatternsOf(key: string, displayName?: string): string[] {
  const out: string[] = [];
  for (const label of [key, displayName]) {
    if (!label) continue;
    const tokens = normalizeKeyName(label).split(' ').filter(Boolean);
    if (!tokens.length) continue;
    out.push(tokens.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join(KEY_TOKEN_SEPARATOR_PATTERN));
  }
  return [...new Set(out)];
}

/**
 * One entry per declared property: canonical key, display name, accepted patterns.
 *
 * `skipSkipped` defaults to false on purpose: a *skipped* property must still be recognized as a
 * key (so its line is consumed as a field boundary instead of being absorbed into the previous
 * value), and Phase 1 then drops it. Filtering it out here made `$source` lines continuation text.
 */
export function propertyKeyInfos(schema: any, options: NObjOptions = {}, { skipSkipped = false }: { skipSkipped?: boolean } = {}): { key: string, displayName: string, patterns: string[] }[] {
  const properties = schema?.properties ?? {};
  return Object.keys(properties)
    .filter(key => !(skipSkipped && isSkippedProperty(properties[key], options)))
    .map(key => {
      // Tier split (owner ruling 2026-11-08): `name` display names and label normalization are
      // FULL features - core-0.1 matches the literal canonical key, so a minimal implementation
      // stays byte-predictable. Expressed as the `keyNames` switch, which the `llm` preset turns on.
      if (keyNameMatchMode(options) === 'literal')
        return { key, displayName: key, patterns: [key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')] };
      return { key, displayName: properties[key].name || key, patterns: keyPatternsOf(key, properties[key].name) };
    });
}

/**
 * Builds a matcher from an ALREADY-ESCAPED pattern source (from keyPatternsOf).
 * Passing a pattern into getObjectKeyRegex's `key` argument would escape the pattern itself
 * (its `[\s_\-]*` separator would become literal brackets) - this is the only sanctioned entry point.
 */
export function keyPatternRegex(pattern: string, forRemoval: boolean = false): RegExp {
  return getObjectKeyRegex(pattern, forRemoval, pattern);
}

/**
 * Returns true if the line content matches the given key.
 * Accepts a literal key, or a list of pre-built patterns from keyPatternsOf.
 */
export function isKeyMatch(lineContent: string, key: string | string[]): boolean {
  if (Array.isArray(key)) return key.some(p => keyPatternRegex(p).test(lineContent));
  return getObjectKeyRegex(key).test(lineContent);
}

/** Removes the key prefix from the line content. */
export function removeKey(lineContent: string, key: string | string[]): string {
  let out = lineContent;
  for (const k of Array.isArray(key) ? key : [key]) {
    out = out.replace(Array.isArray(key) ? keyPatternRegex(k, true) : getObjectKeyRegex(k, true), '').trim();
  }
  return out;
}
