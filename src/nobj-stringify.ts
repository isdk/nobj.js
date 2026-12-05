// SPDX-License-Identifier: Apache-2.0
/**
 * The writer: value -> NObj text.
 *
 * Deliberately thin. Serialization itself is reused from `textify`
 * (`@isdk/ai-tool`); everything NObj-specific lives in the shared adjustment
 * layer (`adjustNObjValue`) or in the defaults below.
 *
 * Defaults are the `core-0.1` writer shape, not a fixed one — every style knob
 * can be overridden by the caller:
 *
 *   `Key: value` + `- ` items + 2-space indent, block form only
 *   (no flow `[a, b]` / `{x: 1}`, no YAML block scalars `|-`),
 *   strings quoted only when quoting protects the reading (`,`/`:` …).
 *
 * Those defaults are what makes `parse(stringify(v)) === v` hold; `textify`'s
 * own defaults (`objectPrefix: '*'`, `inlineStyle: 'auto'`) do not round-trip.
 */
import { TextifyRawText, type TextifyInlineOptions, type TextifyInlineStyleMode, type TextifyNestedArrayStyle, type TextifyStringQuoting, textify } from '@isdk/ai-tool'
import { resolveOptions, type NObjOptions, type ResolvedNObjOptions } from './options'
import type { JSONSchemaLike } from './types'
import { adjustResolvedNObjValue } from './nobj-value'
import { childSchemaOf, itemSchemaOf, schemaAllowsNull } from './schema-walk'

/** Rendering knobs on top of the shared {@link NObjOptions}. */
export interface NObjRenderOptions extends NObjOptions {
  /** Prefix for object entries. Default `''` (bare `Key: value`). */
  objectPrefix?: string
  /** Prefix for array items. Default `'-'`. */
  arrayPrefix?: string
  /** Indent: spaces or a literal string. Default `2`. */
  indent?: string | number
  /** Collapse small containers onto one line. Default `'never'` (block form only — flow form does not round-trip). */
  inlineStyle?: TextifyInlineStyleMode | TextifyInlineOptions
  /** String quoting policy. Default `'auto'`. */
  stringQuoting?: TextifyStringQuoting
  /** Nested array shape. Default `'inline'` (`- - a1`, the core reader's form). */
  nestedArrayStyle?: TextifyNestedArrayStyle
}

/**
 * Renders a value as NObj text.
 *
 * @param value - The value to render.
 * @param schema - Schema describing `value`; drives the shared adjustment
 *                 (empty values, skip directives) and display-name mapping.
 * @param options - Shared options plus writer style knobs. `fillMissing` defaults to
 *                 true here: with an empty-value mode other than `drop`, a declared
 *                 property the value lacks is written in its empty form.
 */
export function stringifyNObj(value: any, schema?: JSONSchemaLike, options: NObjRenderOptions = {}): string {
  // Options are resolved once for the whole render; the profile default (`full`) and every switch
  // default live in `resolveOptions`, not scattered through the writer.
  const resolved = resolveOptions({ fillMissing: true, ...options })
  const adjusted = adjustResolvedNObjValue(value, schema, resolved)
  if (adjusted === undefined)
    return ''
  if (adjusted === null || typeof adjusted !== 'object')
    return textify(adjusted, textifyOptions(options))

  // The writer emits a name the reader of the SAME options accepts (ruling I-32): `displayName` is
  // one `keyNames` form, shared by both directions, so a round trip cannot drift by having the
  // writer invent a spelling the reader was never told to expect. `resolveOptions` picks the
  // profile default; this line only reads it.
  const useNames = resolved.keyNameForms.displayName
  let displayValue = useNames ? applyDisplayNames(adjusted, schema) : adjusted
  // an `x-sep` array is read from one line of separator-separated text, so write it that way
  displayValue = foldSeparatorArrays(displayValue, schema)
  // spelled last: this shape is for the writer alone, and the fold above rebuilds every object it walks
  displayValue = spellNulls(displayValue, schema, resolved)
  return textify(displayValue, textifyOptions(options))
}

function textifyOptions(options: NObjRenderOptions) {
  return {
    objectPrefix: options.objectPrefix ?? '',
    arrayPrefix: options.arrayPrefix ?? '-',
    indent: options.indent ?? 2,
    inlineStyle: options.inlineStyle ?? 'never',
    stringQuoting: options.stringQuoting ?? 'auto',
    nestedArrayStyle: options.nestedArrayStyle ?? 'inline',
  }
}

/**
 * Spell a null in a shape the reader of **these same options** reads back as null (ruling D26).
 *
 * Where the declared type allows null, or declares no type at all, the word is readable: the line
 * channel reads a bare `null` as null exactly when the schema does not say otherwise (ruling D22).
 * Where a type *forbids* null, the word reads back as the text "null", and the format has no other
 * word for it — but `emptyValue: 'null'` is precisely the mode that says an empty member means null,
 * so the empty member is the spelling that comes back unchanged. The reader no longer refuses to
 * write null because of the type (that refusal hid a contract violation); the writer instead picks the
 * shape that survives, which is where knowing the type belongs.
 */
function spellNulls(value: any, schema: JSONSchemaLike | undefined, resolved: ResolvedNObjOptions): any {
  if (resolved.emptyValue !== 'null')
    return value
  if (value instanceof TextifyRawText)
    return value // already the writer's own text; rebuilding it would expose its `text` property
  if (value === null)
    return schemaAllowsNull(schema) ? value : new TextifyRawText('')
  if (Array.isArray(value))
    return value.map(item => spellNulls(item, itemSchemaOf(schema), resolved))
  if (value && typeof value === 'object') {
    const out: Record<string, any> = {}
    for (const [key, child] of Object.entries(value))
      out[key] = spellNulls(child, childSchemaOf(schema, key), resolved)
    return out
  }
  return value
}

/** Rewrite property keys to their schema `name`, mirroring what the parser reads. */
function applyDisplayNames(value: any, schema: any): any {
  if (Array.isArray(value)) {
    const items = itemSchemaOf(schema)
    return value.map(item => applyDisplayNames(item, items))
  }
  if (!value || typeof value !== 'object')
    return value

  const properties = schema?.properties
  const out: Record<string, any> = {}
  for (const [key, child] of Object.entries(value)) {
    const childSchema = (properties && key in properties) ? properties[key] : childSchemaOf(schema, key)
    const written = (typeof childSchema?.name === 'string' && childSchema.name) ? childSchema.name : key
    out[written] = applyDisplayNames(child, childSchema)
  }
  return out
}

/** The separator text the writer joins an `x-sep` array with. */
export function separatorText(xSep: any): string {
  if (typeof xSep === 'string')
    return xSep
  if (xSep instanceof RegExp) {
    const src = xSep.source
    const cls = /^\[\^?(.)[^\]]*\]$/.exec(src) // /[;|]/ -> ';'
    if (cls)
      return cls[1] === '\\' ? src.slice(2, 3) : cls[1]
    if (src.length === 1)
      return src
    const alt = src.split('|')[0]
    if (alt && !/[[\]()*+?{}\\]/.test(alt))
      return alt
  }
  return ';'
}

/**
 * Rewrite `x-sep` arrays into the single-line form the reader splits, escaping the
 * separator inside values (the reader's escape convention is a backslash).
 *
 * Arrays whose items are containers, or whose items would be ambiguous inline (they
 * look like `key: value` pairs), are left in block form instead.
 */
function foldSeparatorArrays(value: any, schema: any): any {
  if (Array.isArray(value)) {
    const items = value.map(item => foldSeparatorArrays(item, itemSchemaOf(schema)))
    const xSep = schema?.['x-sep']
    if (!xSep)
      return items
    if (!items.every(item => item === null || (typeof item !== 'object' && typeof item !== 'undefined')))
      return items
    const sep = separatorText(xSep)
    const parts = items.map(item => String(item).split(sep).join(`\\${sep}`))
    if (parts.some(part => /^[^:\n]{1,64}:\s/.test(part)))
      return items // would read back as an object, not as an item
    // RawText: the joined line must survive the writer's quoting rules untouched
    return new TextifyRawText(parts.join(sep))
  }
  if (value && typeof value === 'object') {
    const out: Record<string, any> = {}
    for (const [key, child] of Object.entries(value))
      out[key] = foldSeparatorArrays(child, childSchemaOf(schema, key))
    return out
  }
  return value
}
