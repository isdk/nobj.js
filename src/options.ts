// SPDX-License-Identifier: Apache-2.0
/**
 * Shared option surface for both directions of NObj.
 *
 * The same base parameters drive parsing (`NObjParseNext`), value adjustment
 * (`adjustNObjValue`) and rendering (`stringifyNObj`), so a round trip cannot
 * drift by carrying two option vocabularies.
 */

/** The minimum interoperable conformance profile. */
export const PROFILE_CORE = 'core-0.1'
/** Everything this package implements on top of `core-0.1`. */
export const PROFILE_FULL = 'full'

export type NObjProfile = typeof PROFILE_CORE | typeof PROFILE_FULL

/**
 * How a key that appears in the text/value but carries no value is expressed.
 *
 * - `'drop'`   — the key is not written at all (the only behaviour defined by `core-0.1`)
 * - `'null'`   — `null`, but only when the schema permits null (otherwise falls back to `'drop'`)
 * - `'raw'`    — the source text as-is; an empty block yields `''` (never invents a container)
 * - `'byType'` — the declared type's empty value: `string → ''`, `array → []`, `object → {}`;
 *                `boolean` / `integer` / `number` have no safe empty value and fall back to `'drop'`
 */
export type EmptyValueMode = 'drop' | 'null' | 'raw' | 'byType'

/** Emitted on the `full` profile when an undeclared key is dropped by `additionalProperties: false`. */
export interface NObjDiagnostic {
  code: 'dropped_key'
  key: string
  /** 1-based line number in the parsed text. */
  line: number
}

/** Directives that mark a property as contract-internal (never parsed, never rendered). */
export const DEFAULT_SKIP_DIRECTIVES = ['$source']

/** Base options shared by parse / adjust / render. */
export interface NObjOptions {
  /** If true, the parser may throw on certain failures (currently not fully implemented). */
  raiseError?: boolean
  /** Directives that mark a property as contract-internal. Defaults to `['$source']`. */
  skipDirectives?: string[]
  /** Conformance profile. Defaults to `'full'`; `'core-0.1'` restricts behaviour to the core subset. */
  profile?: NObjProfile
  /** How empty values are expressed. Defaults to `'drop'`. Ignored on the core profile. */
  emptyValue?: EmptyValueMode
  /** Diagnostic sink. Ignored on the core profile. */
  onDiagnostic?: (d: NObjDiagnostic) => void
  /**
   * Materialize declared properties that are absent from the value, expressing them
   * through `emptyValue`. Only meaningful with `emptyValue` other than `'drop'`
   * (with `'drop'` there is nothing to write). The reader leaves this off — text that
   * never mentioned a key must not invent one — the writer turns it on by default.
   */
  fillMissing?: boolean

  /**
   * How a field label in the text is matched to a schema property.
   * `literal`: the schema key only. `normalized`: the schema key plus a declared display name, with
   * case, separators (`_`, `-`, spaces) and camelCase folded. Default: `literal` on `core-0.1`,
   * `normalized` on `full` (owner ruling: label normalization is a FULL feature).
   */
  keyNames?: KeyMatchMode
  /**
   * Whether a line that is not a declared key may still end the value above it.
   * `declared-only` (default, current behaviour): only declared keys break a value, so an
   * undeclared field is glued onto the previous value (ISSUES I-11).
   * `any-field-line`: any line shaped like a field breaks it; the key itself is kept or dropped by
   * the schema, which is a separate decision.
   */
  boundaries?: FieldValueBoundaryMode
  /** Whether ``` fence markers may be dropped. Default: `'extract'` on `full`, `'off'` on `core-0.1`. */
  fences?: MarkdownFenceMode
  /** What to do with `**bold**` / `_italic_` markers in text. Default: `unwrap-lines` on `full`, `keep` on `core-0.1`. */
  emphasis?: MarkdownEmphasisMode
  /** Whether JSON-looking text goes through the repair path. Default: `'repair'` on `full`, `'off'` on `core-0.1`. */
  pseudoJson?: PseudoJsonRepairMode
}

/**
 * Values of the feature switches above. Named for what they switch, because a type name appears in
 * an import with no surrounding prose to infer it from.
 */
/** How a field label in the text is matched to a schema property name. */
export type KeyMatchMode = 'literal' | 'normalized'
/** What kind of line may end the value of the field above it. */
export type FieldValueBoundaryMode = 'declared-only' | 'any-field-line'
/** Whether ``` fence markers are treated as formatting or as content. */
export type MarkdownFenceMode = 'extract' | 'off'
/**
 * What to do with `**bold**` / `_italic_` markers in the text being parsed.
 * - `'keep'`: text is taken verbatim (what `core-0.1` does - a minimal implementation does no
 *   markdown hygiene at all).
 * - `'unwrap-lines'`: a line whose whole content is wrapped in emphasis, or that opens with an
 *   emphasized label, has that wrapper removed. Emphasis in the middle of a line is never touched.
 * Default: `'unwrap-lines'` on `full` (the production profile cleans markdown noise, values included),
 * `'keep'` on `core-0.1`.
 */
export type MarkdownEmphasisMode = 'keep' | 'unwrap-lines'
/** Whether text that already looks like JSON is routed through the repair path. */
export type PseudoJsonRepairMode = 'repair' | 'off'

/** @deprecated use {@link NObjOptions}; kept for the pre-extraction API. */
export type NObjParseOptions = NObjOptions

/**
 * Options after defaults are applied: every switch is present, so downstream code reads fields
 * instead of re-deriving defaults. `resolveOptions` is applied ONCE per public entry point and the
 * result is threaded through the recursion; applying it to an already-resolved object is a no-op.
 *
 * The default profile is `full` (the production profile). `core-0.1` is opt-in, for checking that a
 * behaviour is one a minimal third-party implementation must reproduce.
 */
export interface ResolvedNObjOptions extends NObjOptions {
  profile: NObjProfile
  /** True when `profile === 'core-0.1'`; carried because it is asked for on almost every line. */
  isCore: boolean
  emptyValue: EmptyValueMode
  skipDirectives: string[]
  fillMissing: boolean
  keyNames: KeyMatchMode
  boundaries: FieldValueBoundaryMode
  fences: MarkdownFenceMode
  emphasis: MarkdownEmphasisMode
  pseudoJson: PseudoJsonRepairMode
}

/**
 * Resolves profile defaults. `core-0.1` deliberately ignores `emptyValue` and
 * `onDiagnostic`: the core profile carries no ISDK contract semantics, so a
 * third-party core implementation never has to reproduce them.
 */
export function resolveOptions(options: NObjOptions = {}): ResolvedNObjOptions {
  const profile = options.profile === PROFILE_CORE ? PROFILE_CORE : PROFILE_FULL
  const isCore = profile === PROFILE_CORE
  return {
    ...options,
    profile,
    isCore,
    emptyValue: isCore ? 'drop' : (options.emptyValue ?? 'drop'),
    skipDirectives: options.skipDirectives ?? DEFAULT_SKIP_DIRECTIVES,
    onDiagnostic: isCore ? undefined : options.onDiagnostic,
    raiseError: options.raiseError,
    fillMissing: isCore ? false : (options.fillMissing ?? false),
    keyNames: keyNameMatchMode(options),
    boundaries: options.boundaries ?? 'declared-only',
    // Owner ruling 2026-11-08 (ISSUES I-21, option A): model-output tolerances belong to `full`.
    // `core-0.1` must stay reproducible by a minimal implementation, so it takes text literally.
    fences: options.fences ?? (isCore ? 'off' : 'extract'),
    emphasis: options.emphasis ?? (isCore ? 'keep' : 'unwrap-lines'),
    pseudoJson: options.pseudoJson ?? (isCore ? 'off' : 'repair'),
  }
}

/**
 * Which key-name matching mode applies: the explicit switch, otherwise the profile's default
 * (`literal` on `core-0.1`, `normalized` on `full`). Owner ruling 2026-11-08: display names and
 * label normalization are FULL features, so a minimal core implementation stays byte-predictable.
 */
export function keyNameMatchMode(options: NObjOptions = {}): KeyMatchMode {
  return options.keyNames ?? ((options.profile ?? PROFILE_FULL) === PROFILE_FULL ? 'normalized' : 'literal')
}

/**
 * The option object for `@isdk/json-repair`, translated from NObj's own switches.
 *
 * ISSUES I-24: the pseudo-JSON path used to pass NObj's resolved options straight through.
 * The names do not overlap, which silently meant "all json-repair defaults", and the pseudo-JSON
 * path then contradicted the switches the line parser honours (alias keys, value boundaries).
 * The two switches with an exact counterpart are mapped here; nothing else is passed.
 */
export interface JsonRepairOptions {
  /** Separator/case-insensitive key matching: json-repair's form of `keyNames: 'normalized'`. */
  keyMatching: boolean
  /** What ends a captured value: at declared keys only, or at any key-shaped text. */
  stringCaptureStrategy: 'conservative' | 'aggressive'
}

export function jsonRepairOptionsOf(options: ResolvedNObjOptions): JsonRepairOptions {
  return {
    keyMatching: options.keyNames === 'normalized',
    stringCaptureStrategy: options.boundaries === 'any-field-line' ? 'conservative' : 'aggressive',
  }
}

/** The active skip directives for these options. */
export function getSkipDirectives(options: NObjOptions): string[] {
  return options.skipDirectives || DEFAULT_SKIP_DIRECTIVES
}

/** True when a property schema carries a skip directive (i.e. it is contract-internal). */
export function isSkippedProperty(propSchema: any, options: NObjOptions): boolean {
  if (!propSchema || typeof propSchema !== 'object')
    return false
  return getSkipDirectives(options).some(d => d in propSchema)
}
