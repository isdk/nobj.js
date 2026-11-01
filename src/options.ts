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
}

/** @deprecated use {@link NObjOptions}; kept for the pre-extraction API. */
export type NObjParseOptions = NObjOptions

/** Options after profile defaults are applied. */
export interface ResolvedNObjOptions {
  profile: NObjProfile
  isCore: boolean
  emptyValue: EmptyValueMode
  skipDirectives: string[]
  onDiagnostic?: (d: NObjDiagnostic) => void
  raiseError?: boolean
  fillMissing: boolean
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
    profile,
    isCore,
    emptyValue: isCore ? 'drop' : (options.emptyValue ?? 'drop'),
    skipDirectives: options.skipDirectives ?? DEFAULT_SKIP_DIRECTIVES,
    onDiagnostic: isCore ? undefined : options.onDiagnostic,
    raiseError: options.raiseError,
    fillMissing: isCore ? false : (options.fillMissing ?? false),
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
