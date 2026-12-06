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
import type { EmptyMember } from '@isdk/json-repair'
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
export function emptyValueFor(schema: any, opts: ResolvedNObjOptions): any {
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
 * Settle the members the repair library was told about and given nothing for, one by one (ruling D27).
 *
 * `emptyValue: 'byType'` is the mode the library's switch cannot state: it is one setting for a whole
 * document, while "what does an empty value of *this* type look like" is a question about the Schema.
 * The library therefore names the members it settled — path, key, and whether a value was written or
 * the text ran out behind the key — and the answer is applied here, with the same table the line
 * channel uses ({@link emptyValueFor}), so a member left empty means the same thing whichever channel
 * read it. A type with no empty shape falls back to drop here too, which is what the line channel does.
 *
 * Walked back to front, as the library's own settling does: dropping a list element must not move the
 * position a later-recorded element was named at.
 */
export function settleEmptyMembersByType(
  value: any,
  schema: JSONSchemaLike | undefined,
  members: readonly EmptyMember[] | undefined,
  options: ResolvedNObjOptions,
): void {
  if (options.emptyValue !== 'byType' || !members?.length)
    return
  for (const member of [...members].reverse()) {
    const at = levelAt(schema, value, member.path)
    if (!at)
      continue
    const isList = Array.isArray(at.node)
    const child = isList ? itemSchemaOf(at.schema) : childSchemaOf(at.schema, String(member.key))
    const shape = emptyValueFor(child, options)
    if (isList) {
      const index = Number(member.key)
      if (!Number.isInteger(index) || index < 0)
        continue
      if (shape === SKIP)
        at.node.splice(index, 1)
      else if (index < at.node.length)
        at.node[index] = shape
      else
        at.node.push(shape)
      continue
    }
    const key = String(member.key)
    if (shape === SKIP)
      delete at.node[key]
    else
      at.node[key] = shape
  }
}

/**
 * Remove the members a cut created — the ones the repair marks `created: false`, "the input simply ran
 * out behind the key" (ruling D28).
 *
 * `emptyValue` answers what a member the model named and left empty should hold. It says nothing about
 * a member the output never reached: `null` / `""` / `[]` there read like an answer the model never
 * gave. Removed back to front, as {@link settleEmptyMembersByType} does — taking one list element out
 * must not move the positions the repair recorded after it.
 */
export function dropCutMembers(value: any, members: readonly EmptyMember[]): void {
  if (!members.length)
    return
  for (const member of [...members].reverse()) {
    const at = levelOf(value, member.path)
    if (!at)
      continue
    if (Array.isArray(at)) {
      const index = Number(member.key)
      if (Number.isInteger(index) && index >= 0 && index < at.length)
        at.splice(index, 1)
      continue
    }
    delete at[String(member.key)]
  }
}

/**
 * The object or list a recorded path names in the value, without creating a level the text never
 * reached — {@link levelAt} fills a container in order to write into it; this one only looks.
 */
function levelOf(value: any, path: readonly (string | number)[]): any {
  let node = value
  for (const segment of path) {
    if (!node || typeof node !== 'object')
      return undefined
    node = Array.isArray(node) ? node[Number(segment)] : node[String(segment)]
  }
  return node && typeof node === 'object' ? node : undefined
}

/**
 * The object or list a recorded path names, with the schema that governs it. A level the contract says
 * is a container but the text never got to gets that container — writing an empty member inside it is
 * what this mode would have written anyway; anything else is a guess, so the member is left alone.
 */
function levelAt(schema: any, value: any, path: readonly (string | number)[]): { node: any; schema: any } | undefined {
  let node = value
  let level = schema
  for (const segment of path) {
    if (!node || typeof node !== 'object')
      return undefined
    if (Array.isArray(node)) {
      level = itemSchemaOf(level)
      const index = Number(segment)
      if (!Number.isInteger(index) || index < 0 || index >= node.length)
        return undefined
      node = node[index]
      continue
    }
    level = childSchemaOf(level, String(segment))
    const key = String(segment)
    if (node[key] === undefined) {
      const types = declaredTypes(level)
      if (!types.includes('array') && !types.includes('object'))
        return undefined
      node[key] = types.includes('array') ? [] : {}
    }
    node = node[key]
  }
  return node && typeof node === 'object' ? { node, schema: level } : undefined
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
