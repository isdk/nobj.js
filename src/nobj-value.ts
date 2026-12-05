// SPDX-License-Identifier: Apache-2.0
/**
 * The low-level value layer of NObj.
 *
 * `adjustNObjValue` is the single place where the shared options
 * (`emptyValue`, `skipDirectives`) turn into concrete data. Both directions run
 * through it, so what the parser emits and what the renderer accepts cannot
 * drift apart:
 *
 *   text --NObjParseNext--> value --adjustNObjValue--> value --stringifyNObj--> text
 *
 * It decides how a key that carries no value gets expressed, drops contract-internal
 * (`skipDirectives`) properties, and orders keys as the schema declares them. It adds
 * a key only when `fillMissing` is on (the writer's default with an empty-value mode
 * other than `drop`); reading never does — text that did not mention a key must not
 * invent one.
 */
import type { JSONSchemaLike } from './types'
import { type NObjOptions, type ResolvedNObjOptions, isSkippedProperty, resolveOptions } from './options'
import { childSchemaOf, declaredTypes, itemSchemaOf, propertiesOf } from './schema-walk'

/** Marker: the key / element must be omitted. */
const SKIP = Symbol('nobj.skip')

/**
 * Returns a copy of `value` adjusted to the shared NObj options.
 *
 * @param value - Any JSON-ish value (the parser's result, or the object to render).
 * @param schema - Schema describing `value`; used for type-directed empty values,
 *                 null permission, and skip-directive lookup. Missing schema means
 *                 "no information": null stays allowed, containers stay untouched.
 * @param options - The shared NObj options (`emptyValue`, `skipDirectives`, `profile`).
 */
export function adjustNObjValue(value: any, schema?: JSONSchemaLike, options: NObjOptions = {}): any {
  return adjustResolvedNObjValue(value, schema, resolveOptions(options))
}

/**
 * Same as {@link adjustNObjValue}, for callers that resolved their options once at their own entry
 * point (the parser does this) rather than re-deriving defaults at every layer.
 */
export function adjustResolvedNObjValue(value: any, schema: JSONSchemaLike | undefined, options: ResolvedNObjOptions): any {
  const resolved = adjustValue(value, schema, options)
  return resolved === SKIP ? undefined : resolved
}

function adjustValue(value: any, schema: any, opts: ResolvedNObjOptions): any {
  if (value === undefined)
    return emptyValueFor(schema, opts)

  if (value === null)
    return null

  if (Array.isArray(value)) {
    const itemSchema = itemSchemaOf(schema)
    const out: any[] = []
    for (const item of value) {
      const next = adjustValue(item, itemSchema, opts)
      if (next !== SKIP)
        out.push(next)
    }
    return out
  }

  if (typeof value === 'object') {
    const properties = propertiesOf(schema)
    const out: Record<string, any> = {}
    // declared keys first, in schema order, then whatever else the value carries
    const keys: [string, any][] = []
    // an empty container stays empty: filling it would invent keys nothing mentioned
    const fill = opts.fillMissing && Object.keys(value).length > 0
    if (properties) {
      for (const key of Object.keys(properties)) {
        if (key in value)
          keys.push([key, value[key]])
        else if (fill)
          keys.push([key, undefined])
      }
    }
    for (const key of Object.keys(value)) {
      if (!properties || !(key in properties))
        keys.push([key, value[key]])
    }
    for (const [key, child] of keys) {
      const childSchema = childSchemaOf(schema, key)
      // contract-internal properties never travel in either direction
      if (isSkippedProperty(childSchema, opts))
        continue
      const next = adjustValue(child, childSchema, opts)
      if (next !== SKIP)
        out[key] = next
    }
    return out
  }

  return value
}

/** The empty-value decision for a missing/empty value under a schema. */
function emptyValueFor(schema: any, opts: ResolvedNObjOptions): any {
  switch (opts.emptyValue) {
    case 'null':
      // The caller asked for an empty value to be written as null, and the reader does not overrule
      // that because the declared type forbids null (ruling D26): whether the result then violates
      // the contract is the Schema layer's report, not a reason to make the field disappear. The old
      // guard solved a different problem — reading `Key: null` as *text* under a string type yields the
      // string "null" — which a written null from the repair rung never has.
      return null

    case 'raw': {
      // raw = the source text as-is; an empty block is the empty string.
      // Never fabricate a container for array/object fields.
      const t = declaredTypes(schema)
      if (t.includes('array') || t.includes('object'))
        return SKIP
      return ''
    }

    case 'byType': {
      const t = declaredTypes(schema)
      if (t.includes('string'))
        return ''
      if (t.includes('array'))
        return []
      if (t.includes('object'))
        return {}
      // boolean / integer / number have no safe empty value; unknown type: don't invent
      return SKIP
    }

    case 'drop':
    default:
      return SKIP
  }
}

/**
 * Options for {@link pruneEmptyValues}.
 *
 * This is deliberately separate from `emptyValue` (which only decides how an
 * *absent* value is written). Pruning is a data-level cleanup: useful before
 * handing a value to another LLM, where empty fields invite fabrication.
 */
export interface PruneEmptyOptions {
  /**
   * Which container levels get scanned: the root container is level 1, its
   * children level 2, and so on. `1` prunes only the root's direct values;
   * `0` prunes nothing. Default: unlimited.
   */
  maxDepth?: number
  /** Treat `null` as empty. Default `false` — `null` means "explicitly empty". */
  includeNull?: boolean
  /** Treat `0` / `NaN` as empty. Default `false`. */
  includeZero?: boolean
  /** Treat `false` as empty. Default `false`. */
  includeFalse?: boolean
  /** Treat whitespace-only strings as empty. Default `true`. */
  whitespaceIsBlank?: boolean
  /** Keys that are never pruned, whatever their value. */
  keep?: string[]
}

const PRUNE_KEEP = Symbol('nobj.prune.keep')

/**
 * Returns a copy of `value` with empty entries removed: `undefined`, `''`,
 * empty arrays, empty objects (and, on request, `null` / `0` / `false`).
 *
 * A container that becomes empty after pruning its children is itself pruned,
 * so `[{ note: '' }]` disappears rather than leaving `[{}]`. The root is the
 * exception: it collapses to `{}` / `[]` instead of vanishing.
 *
 * @param value - Any JSON-ish value.
 * @param options - See {@link PruneEmptyOptions}.
 */
export function pruneEmptyValues(value: any, options: PruneEmptyOptions = {}): any {
  const resolved = {
    maxDepth: options.maxDepth ?? Number.POSITIVE_INFINITY,
    includeNull: options.includeNull ?? false,
    includeZero: options.includeZero ?? false,
    includeFalse: options.includeFalse ?? false,
    whitespaceIsBlank: options.whitespaceIsBlank ?? true,
    keep: new Set(options.keep ?? []),
  }
  const result = prune(value, resolved, 0)
  // the root is never pruned away: it collapses to its empty form instead
  if (result === PRUNE_KEEP)
    return Array.isArray(value) ? [] : (value && typeof value === 'object' ? {} : undefined)
  return result
}

function prune(value: any, o: Required<Omit<PruneEmptyOptions, 'keep'>> & { keep: Set<string> }, depth: number): any {
  if (isEmptyLeaf(value, o))
    return PRUNE_KEEP

  const canDescend = depth < o.maxDepth
  if (!canDescend || value === null || typeof value !== 'object')
    return value

  if (Array.isArray(value)) {
    const out: any[] = []
    for (const item of value) {
      const next = prune(item, o, depth + 1)
      if (next !== PRUNE_KEEP)
        out.push(next)
    }
    return out.length ? out : PRUNE_KEEP
  }

  const out: Record<string, any> = {}
  let kept = false
  for (const [key, child] of Object.entries(value)) {
    const next = prune(child, o, depth + 1)
    if (next === PRUNE_KEEP && !o.keep.has(key))
      continue
    out[key] = next === PRUNE_KEEP ? child : next
    kept = true
  }
  return kept ? out : PRUNE_KEEP
}

function isEmptyLeaf(value: any, o: { includeNull: boolean, includeZero: boolean, includeFalse: boolean, whitespaceIsBlank: boolean }): boolean {
  if (value === undefined)
    return true
  if (value === null)
    return o.includeNull
  if (typeof value === 'string')
    return value === '' || (o.whitespaceIsBlank && value.trim() === '')
  if (typeof value === 'number')
    return o.includeZero && (value === 0 || Number.isNaN(value))
  if (typeof value === 'boolean')
    return o.includeFalse && value === false
  if (Array.isArray(value))
    return false // decided after pruning children
  if (typeof value === 'object')
    return Object.keys(value).length === 0
  return false
}
