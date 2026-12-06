// SPDX-License-Identifier: Apache-2.0
import type { RepairOptions as LibRepairOptions } from '@isdk/json-repair'
import { KEY_SEPARATORS } from './field-label'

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

/**
 * An undeclared key dropped because the Schema's `additionalProperties` forbids it (the `full` profile
 * only). Reported under this name on either channel: the line parser drops the line, and the pseudo-JSON
 * rung drops the member. Which channel read the bytes does not decide whether a consumer can see it.
 */
export interface NObjDroppedKeyDiagnostic {
  code: 'dropped_key'
  key: string
  /** 1-based line number in the parsed text. */
  line: number
}

/**
 * Text the pseudo-JSON rung dropped to get at the document: the prose, fence or `---` wrapper a
 * model put around it. `@isdk/json-repair` reports it as `RepairResult.discarded`; NObj forwards it
 * verbatim. Locating is a tolerance, and a tolerance that is invisible is not an implementation
 * (the same demand ruling D13 makes of `fences` and `pseudoJson`).
 */
export interface NObjDroppedTextDiagnostic {
  code: 'json_text_dropped'
  text: string
}

/**
 * A line the reader skipped as document furniture: a rule (`---`, `***`, `___`), a document end
 * (`...`), or a rule naming a format the schema can read (`--- yaml`). Skipping is a tolerance, so
 * it is stated — the same demand ruling D13 makes of `fences` and `pseudoJson`.
 */
export interface NObjNoiseSkippedDiagnostic {
  code: 'noise_skipped'
  /** The line as it appeared in the text. */
  text: string
  /** 1-based line number in the parsed text. */
  line: number
}

/**
 * A line whose label the Schema declares, sitting at an indent that is not its level's (I-38).
 * Reported whether or not anything was corrected: by default such a line is continuation text of the
 * value above it (ruling D17), and a scalar value drops it — a lost field nobody was told about is
 * what this report exists to make visible.
 *
 * `what: 'item'` is the same hazard on a list item. The reader never rebuilds a list from it: under
 * a list there is no declared name to vouch for the line, so re-adopting it would be guessing.
 */
export interface NObjIndentMismatchDiagnostic {
  code: 'indent_mismatch'
  /** What the line is: a field label, or a list item. */
  what: 'key' | 'item'
  /** The declared key the line names; `null` for a list item. */
  key: string | null
  /** 1-based line number in the parsed text. */
  line: number
  /** Leading whitespace counted in characters, where a tab is one — the rule the reader follows. */
  indent: number
  /** The indent of the level the line was read at. */
  expectedIndent: number
  /** Whether the line was re-adopted as a field (`correctKeyIndent`). */
  fixed: boolean
  /** Why it went the way it went, so a caller can tell a refusal from a disabled switch. */
  why: 'fixed' | 'duplicate' | 'switch_off' | 'array_item'
}

/**
 * A declared `integer`/`number` whose value leads with a number and then says something else
 * (`42 apples` → `42`). Reading the leading number IS the conversion (ruling D21) — what the conversion
 * costs is the rest of the text, and a cost that deletes content is stated rather than kept quiet
 * (ruling D13). The most common way to meet this is a field the indent rule left inside a value
 * (ruling D20): the value is `1\nB: 2`, the number is `1`, and `B: 2` is what disappeared.
 *
 * A value that does not lead with a number is a conversion miss and stays text (ruling D6), which is
 * reported by nothing: the reader kept every byte it was given.
 */
export interface NObjNumberTruncatedDiagnostic {
  code: 'number_truncated'
  /** The declared type that asked for a number. */
  type: 'integer' | 'number'
  /** 1-based line where the value starts. */
  line: number
  /** The value as written. */
  text: string
  /** What the reader returned. */
  value: number
  /** The text the conversion did not use. */
  dropped: string
}

/**
 * A backslash a quoted value carries that strict JSON defines no escape for (`\d`, `\C`, `\x41`, a
 * trailing lone `\`). The bytes are kept — a backslash is content, and only the escapes JSON defines
 * decode (ruling D15) — and the declining is recorded, so a caller can see the one place the reader
 * looked at something and chose not to act. `@isdk/json-repair` flags the same event on the
 * pseudo-JSON rung (`invalid-escape`); NObj reports both under this name, because which channel read
 * the bytes may not decide whether the caller can see it (I-25's rule).
 *
 * Only quoted values are in scope: outside quotes there is no escape syntax to fail, so `V: C:\Users`
 * is text and stays unremarked.
 */
export interface NObjInvalidEscapeDiagnostic {
  code: 'invalid_escape'
  /** 1-based line the quoted value sits on. */
  line: number
  /** The sequences as written (`['\U']`), duplicates folded; `['\']` is a trailing lone backslash. */
  escapes: string[]
}

/**
 * A document the output never finished: a bracket the body opened was still open when the text
 * stopped (ruling D28). Reading back what arrived is a tolerance, and its cost is the rest of the
 * write, so it is stated (the demand D13 makes of every tolerance).
 *
 * It is its own code and not `json_text_dropped` because the caller does something different with
 * each: wrapper prose is typesetting, an unfinished write is content that never came, and the answer
 * to that is to ask again.
 *
 * `keys` names the members the cut created — a key the text wrote and then ran out behind. They are
 * **absent** from the result under every `emptyValue`: writing `null` / `""` / `[]` there would
 * finish the model's sentence for it. D26's licence is "the model named this member and gave it
 * nothing"; a cut never gave that fact. `dropped` is the fragment the cut took with it, which the
 * repair hands back.
 */
export interface NObjTruncatedOutputDiagnostic {
  code: 'output_truncated'
  /** 1-based line the text stops on — where the cut fell. */
  line: number
  /** The members the cut created, named as the Schema declares them; absent from the result. */
  keys: string[]
  /** The text the cut took, as the repair named it. */
  dropped: string[]
}

/** What the reader noticed about the text it was given. Emitted on `full` only. */
export type NObjDiagnostic =
  | NObjDroppedKeyDiagnostic
  | NObjDroppedTextDiagnostic
  | NObjNoiseSkippedDiagnostic
  | NObjIndentMismatchDiagnostic
  | NObjNumberTruncatedDiagnostic
  | NObjCandidateChoiceDiagnostic
  | NObjNullFromTextDiagnostic
  | NObjInvalidEscapeDiagnostic
  | NObjTruncatedOutputDiagnostic

/**
 * A choice the reader made between the alternatives one Schema offered (`oneOf`, `anyOf`, or a type
 * written as an array). It is reported whether or not the choice was a guess, as `indent_mismatch`
 * is: `key_lines` / `markers` / `scalar` mean a candidate's structure matched the bytes, while
 * `null_word`, `string_fallback` and `no_candidate` mean nothing matched and the reader settled
 * (ruling D23). `no_candidate` is the loud one — the value's shape came from the first candidate
 * listed, so the same contract written in another order would have produced another value.
 *
 * Reporting is not correcting: the reader does not refuse the field or change the value because a
 * ground is a guess. Deciding what to do with it belongs to the contract layer (ruling D13).
 */
export interface NObjCandidateChoiceDiagnostic {
  code: 'candidate_choice'
  /** 1-based line where the block the alternatives were offered for starts. */
  line: number
  /** How many alternatives the Schema put on offer. */
  alternatives: number
  /** The type of the candidate the reader settled on. */
  chosen: string
  /** The ground the choice was made on. */
  why: 'key_lines' | 'markers' | 'scalar' | 'null_word' | 'string_fallback' | 'no_candidate'
}

/**
 * Text a declared `type: 'null'` replaced with `null`. The type asks for nothing, and the model wrote
 * something: the bytes disappear from the result, which is the same cost ruling D21 makes a number
 * conversion declare. An empty value is not this — an empty value is the `emptyValue` rule.
 */
export interface NObjNullFromTextDiagnostic {
  code: 'null_from_text'
  /** 1-based line where the value starts. */
  line: number
  /** The value as written, which nothing in the result now carries. */
  text: string
  /** What the reader returned. */
  value: null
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
   * Which spellings of a declared property name the text may use. A SET, not a mode: every
   * member is one spelling axis, purchasable on its own.
   *
   * - `'case'` — `COUNTRY` is `Country`.
   * - `'separators'` — the written word boundary is free, **including its count**: `Official-Language`,
   *   `Official language`, `Official  language` (a run, a tab, an en dash — the characters are
   *   {@link KEY_SEPARATORS}, one closed list for both reading channels). The line-identity grammar
   *   reads this form too, so a label written with a run is a field line and not a continuation of
   *   the value above it (ruling D19; the closed set is why `\s` is not the answer — NBSP and an
   *   ideographic space are content unless the list says otherwise). camelCase writes that boundary as
   *   a letter-case change, so it is only reached together with `'case'`.
   * - `'displayName'` — the `name` the Schema declares for a property is a spelling of it, in both
   *   directions: the reader binds it, the writer emits it.
   *
   * `false` is the empty set (the canonical key, byte for byte), `true` is every member, a bare
   * member is a one-member set. Default: `['displayName']` on `core-0.1` — the name in the text is
   * the name the Schema prints, and nothing else may differ, which is what keeps a minimal core
   * implementation byte-predictable — and every member on `full` (ruling I-32).
   */
  keyNames?: boolean | KeyNameForm | readonly KeyNameForm[]
  /**
   * What ends a string value: the next line that is **key-shaped at the same indent** (ruling D11
   * grammar, D17 boundary), whatever that key is declared as.
   * `any-field-line` (default): an undeclared key-shaped line ends the value above it; whether its
   * key reaches the result is the schema's decision (`additionalProperties`), a separate question.
   * `declared-only` (compatibility arm): only declared keys break a value, so an undeclared field is
   * glued onto the previous value. Kept reachable and observable (D13), not the default (D17).
   */
  boundaries?: FieldValueBoundaryMode
  /** Whether ``` fence markers may be dropped. Default: `'extract'` on `full`, `'off'` on `core-0.1`. */
  fences?: MarkdownFenceMode
  /** What to do with `**bold**` / `_italic_` markers in text. Default: `unwrap-lines` on `full`, `keep` on `core-0.1`. */
  emphasis?: MarkdownEmphasisMode
  /** Whether JSON-looking text goes through the repair path. Default: `'repair'` on `full`, `'off'` on `core-0.1`. */
  pseudoJson?: PseudoJsonRepairMode
  /**
   * Whether the pseudo-JSON rung may find the JSON **inside** the text instead of reading the text
   * as one JSON document: prose and `---` wrappers around the document are dropped and reported
   * (`onDiagnostic`, code `json_text_dropped`), and rival fragments are ranked by Schema fit.
   * The name is the library's (`@isdk/json-repair`), so the same switch reads the same way on both
   * sides of the boundary (ruling D14).
   *
   * It also widens the gate: with `false` only text that is itself bracket-delimited reaches the
   * rung; with `true`, text whose **document body** is bracket-delimited once the chatter lines
   * around it are ignored does too. A line-channel text that merely mentions brackets
   * (`note: see {foo}`) never opens the gate either way.
   * Default: `true` on `full`, `false` on `core-0.1`.
   */
  locate?: boolean
  /**
   * Whether a whole line that is document furniture — a rule (`---`, `***`, `___`, `- - -`), a
   * document end (`...`), or a rule naming a readable format (`--- yaml`) — is skipped or taken as
   * text. Ruling D16. `full` skips and reports `noise_skipped`; `core-0.1` keeps the bytes, because
   * a minimal implementation does no markdown hygiene (the line ruling D9/D13/D15 draw).
   *
   * A skipped marker never ends a block: the lines after it still belong to the document. Ending the
   * block instead deletes the text after the rule, which is the failure D2's value fidelity forbids.
   */
  markers?: DocMarkerMode
  /**
   * Whether a key the Schema declares, written at an indent that is not its level's, is corrected:
   * the line becomes a field of that level instead of continuation text of the value above it (I-38).
   *
   * Fixed whatever this switch says: an indent unit is one character, so a tab is one unit and tabs
   * may be mixed with spaces; and a value ends at the next key-shaped line **at the same indent**
   * (ruling D17), which is exactly why a sibling one space off is continuation text and not a field.
   *
   * The correction is guarded, because a deeper line under a string genuinely is its continuation:
   * a host the Schema declares as `object`/`array` keeps its deeper lines (that is nesting, not a
   * mistake); for any other host, a key that also appears at its own indent is left where the text
   * put it, since the text already gave that field a home. A key the Schema does not declare is
   * never re-adopted, and nothing crosses a level.
   *
   * `full` only, default `false`: it is a tolerance, and a cheap one. Measured on recorded model output
   * (`bench/model-write/probes/reader-option-ablation.mts` in `@isdk/nobj-paper`), turning it on moves
   * field recall by 0 at both sizes: what it buys is the report below, not the recall. `core-0.1`
   * carries no such switch. Deliberately not mapped into `@isdk/json-repair` — the JSON channel reads
   * no structure from indentation (ruling D14 asks for a mapping or a statement; this is the statement).
   */
  correctKeyIndent?: boolean
}

/**
 * Values of the feature switches above. Named for what they switch, because a type name appears in
 * an import with no surrounding prose to infer it from.
 */
/**
 * One spelling axis of a declared property name. See {@link NObjOptions.keyNames}.
 * Named for what may differ, so a set of them reads as the permission it grants.
 */
export type KeyNameForm = 'case' | 'separators' | 'displayName'

/** Every form `keyNames` can name, in the order the projection lists them. */
export const KEY_NAME_FORMS: readonly KeyNameForm[] = ['case', 'separators', 'displayName']

/** {@link NObjOptions.keyNames} after the profile default is applied: one flag per form. */
export type ResolvedKeyNames = Record<KeyNameForm, boolean>

/** What kind of line may end the value of the field above it. */
export type FieldValueBoundaryMode = 'declared-only' | 'any-field-line'
/** Whether ``` fence markers are treated as formatting or as content. */
export type MarkdownFenceMode = 'extract' | 'off'
/** Whether a whole line of document furniture (`---`, `...`, `--- yaml`) is skipped or kept as text. */
export type DocMarkerMode = 'skip' | 'keep'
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
  /**
   * `keyNames` resolved to one flag per form. Named apart from the option it resolves because the
   * resolved shape is not a legal option value: a reader that re-derived it would re-pick a profile
   * default, and the parser must not do that (same reasoning as `isCore`).
   */
  keyNameForms: ResolvedKeyNames
  boundaries: FieldValueBoundaryMode
  fences: MarkdownFenceMode
  emphasis: MarkdownEmphasisMode
  pseudoJson: PseudoJsonRepairMode
  locate: boolean
  markers: DocMarkerMode
  correctKeyIndent: boolean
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
    keyNameForms: keyNameFormsOf(options),
    boundaries: options.boundaries ?? 'any-field-line',
    // Ruling D13, option A: model-output tolerances belong to `full`.
    // `core-0.1` must stay reproducible by a minimal implementation, so it takes text literally.
    fences: options.fences ?? (isCore ? 'off' : 'extract'),
    emphasis: options.emphasis ?? (isCore ? 'keep' : 'unwrap-lines'),
    pseudoJson: options.pseudoJson ?? (isCore ? 'off' : 'repair'),
    locate: options.locate ?? !isCore,
    markers: options.markers ?? (isCore ? 'keep' : 'skip'),
    correctKeyIndent: isCore ? false : (options.correctKeyIndent ?? false),
  }
}

/**
 * Which name forms apply: the set the caller names, otherwise the profile's default —
 * `['displayName']` on `core-0.1`, every form on `full` (ruling I-32: the tiers are statements
 * about these forms, nothing else).
 *
 * A name outside {@link KEY_NAME_FORMS} is an error rather than a silently empty set: a typo in a
 * permission reads as a strictness choice, and strictness looks like success.
 */
export function keyNameFormsOf(options: NObjOptions = {}): ResolvedKeyNames {
  const given = options.keyNames ?? (options.profile === PROFILE_CORE ? ['displayName'] : true)
  const wanted: readonly KeyNameForm[] =
    typeof given === 'boolean' ? (given ? KEY_NAME_FORMS : [])
      : typeof given === 'string' ? [given]
        : given
  for (const form of wanted) {
    if (!KEY_NAME_FORMS.includes(form))
      throw new TypeError(`keyNames: unknown form ${JSON.stringify(form)} (expected one of ${KEY_NAME_FORMS.join(', ')})`)
  }
  const forms = { case: false, separators: false, displayName: false } as ResolvedKeyNames
  for (const form of wanted) forms[form] = true
  return forms
}

/**
 * `keyNames` in the shape `@isdk/json-repair` reads. The two libraries name the same permission
 * differently (`keyNames` / `keyMatching`), so the mapping is written once, here, and states every
 * field: inheriting the repair library's `true` would silently add its separator set and drop the
 * Schema's display names, which is exactly the drift ruling D14 forbids.
 *
 * `displayName` has no counterpart form: a name the Schema declares under `name` is not a spelling
 * the repair may guess, so it travels as a declared `aliases` entry instead.
 */
export interface JsonKeyMatchSpec {
  /** The forms the repair folds itself. `displayName` is not one of them - see `aliases`. */
  forms: readonly ('case' | 'separators')[]
  /** NObj's separator characters, not the repair library's default set. */
  separators: readonly string[]
  /** Canonical property name -> the other spellings the Schema declares for it. */
  aliases: Record<string, readonly string[]>
}

/**
 * The option object for `@isdk/json-repair`, translated from NObj's own switches.
 *
 * Ruling D14: the pseudo-JSON path must not receive NObj's resolved options straight through. The
 * names do not overlap, which would silently mean "all json-repair defaults", and the pseudo-JSON
 * path would then contradict the switches the line parser honours (alias keys, value boundaries).
 * Every switch the parse depends on is mapped or stated here; nothing is inherited.
 */
export interface JsonRepairOptions {
  /** The key-name contract, spelled out: which forms may differ, and which names are declared. */
  keyMatching: JsonKeyMatchSpec
  /** What ends a captured value: at declared keys only, or at any key-shaped text. */
  stringCaptureStrategy: 'conservative' | 'aggressive'
  /**
   * Finding the JSON inside the text (prose, `---`, several fragments). NObj's own switch, mapped
   * from `NObjOptions.locate`; `false` is the 0.1.x behaviour of reading the whole text as one
   * document. What locating drops is reported, and NObj forwards that report (`json_text_dropped`).
   */
  locate: boolean
  /** How rival fragments are chosen once locating finds more than one. */
  onMultiple: 'best' | 'last' | 'first' | 'throw'
  /** What happens to text the repair gave up. `'report'` keeps it in `RepairResult.discarded`. */
  onDiscard: 'report' | 'throw' | 'ignore'
  /** Reading another language's bare tokens (`None`, `undefined`) as a literal. Off here: the
   *  pseudo-JSON channel takes such a token as the text the model wrote. Ruling D22 made that the
   *  rule for both channels — a property the contract declares without a type is text unless its own
   *  bytes are JSON's `null` / `true` / `false` or a decimal number (`UNTYPED_BASE_LITERALS`,
   *  `UNTYPED_NUMBER_PATTERN` in `nobj-parse.ts`). Turning this on would ask the library for a
   *  dictionary NObj does not have. */
  literals: boolean
  /** A record where the contract declares a list is read as one item of it. */
  wrapArrays: boolean
  /** A key or separator the output was cut off at is dropped, and reported by the library. */
  dangling: boolean
  /**
   * How much a backslash is trusted as an escape: `'json'` here, and the same rule in the line
   * channel (ISSUES I-41). What strict JSON defines decodes - that is how a model puts a newline
   * or a quote inside a string; anything else (`\d`, `\C`, `\$`, `\alpha`, a Windows path) is the
   * model's content and keeps its backslash. `'json5'` deleted that backslash, and `'raw'` would
   * un-decode `"a\nb"` and leave `\"` in the value, so the same bytes would mean one thing as
   * valid JSON (the library parses those with `JSON.parse`) and another as one comma off.
   */
  escapes: 'json5' | 'json' | 'raw'
  /** Where a quoted value ends when its own quote was left open. NObj's boundary rules decide that. */
  unescapedQuotes: 'keep' | 'declared' | 'lookahead'
  /** Skipping comment syntax between members. In a label-per-line contract `#` is content. */
  comments: boolean
  /**
   * Coercing a value to the type the Schema declares (`"Approx. 1,200.50 USD"` -> `1200.5`).
   * Stated because the line channel converts too: if this ever turned off, the same bytes would give
   * a number through the pseudo-JSON channel and text through the line channel.
   */
  coerceTypes: boolean
  /**
   * The JSON Schema keyword `additionalProperties`, as the default for every level that does not
   * state it. `true` is JSON Schema's own assumption and what the line channel does with a key it
   * does not declare; a level that writes its own keyword outranks this default either way.
   */
  additionalProperties: boolean | object
  /**
   * How a member the model named and then gave no value to comes out — the library's word for the
   * question NObj calls `emptyValue`. Its domain is three, not ours: `'keep'` leaves the empty text
   * the parse produced, `'drop'` leaves the member out, `'null'` writes JSON's null. It never
   * touches an empty string the model actually wrote: that is content on either channel (ruling D26).
   * `byType` has no counterpart here: it asks what shape the *declared type* implies, and this switch
   * is one setting for the whole document. The library names the members it settled
   * ({@link REPAIR_EMPTY_VALUE}); the shapes are NObj's to fill (ruling D27).
   */
  emptyValue: JsonRepairEmptyValueMode
}

/** The repair library's three settings for a member it was told about and given nothing for. */
export type JsonRepairEmptyValueMode = 'keep' | 'drop' | 'null'

/**
 * NObj's four modes onto the library's three (ruling D26): the pseudo-JSON rung honours `emptyValue`
 * for the shapes the library can express, so a member left empty answers the same way whichever
 * channel read it. `byType` goes to `'keep'` — the answer that loses nothing — and the per-type shapes
 * are applied afterwards from the members the library names (`settleEmptyMembersByType`, ruling D27).
 * A library build that names no members (`0.3.0` as published) loses that half in silence, so the floor is
 * `0.3.1`, the release that carries both switches; the tripwire in
 * `test/nobj-empty-value-channels.test.ts` asks the dependency for them by name.
 */
export const REPAIR_EMPTY_VALUE: Record<EmptyValueMode, JsonRepairEmptyValueMode> = {
  drop: 'drop',
  null: 'null',
  raw: 'keep',
  byType: 'keep',
}

/**
 * Every switch the library owns has to be named by {@link JsonRepairOptions} — written out, mapped,
 * or stated as deliberately inherited. This is the guard that actually fires when the library renames
 * a switch or adds one: it is a type error here, not a silent return to the library's default.
 * (The intersection type on {@link REPAIR_BASE} only catches a library that *narrows the value domain*
 * of a switch already written - what `0.3.0` did to `additionalProperties`. Renames, removals and
 * moved defaults are invisible to it, because every library option is optional and our own interface
 * keeps the name.)
 */
type AssertNever<T extends never> = T
export type LibrarySwitchesAllNamed = AssertNever<Exclude<keyof LibRepairOptions, keyof JsonRepairOptions>>

/**
 * What NObj relies on from the repair library, stated rather than inherited (ISSUES I-40).
 *
 * `@isdk/json-repair@0.2.0` turned locating, list-wrapping, foreign literals and escape decoding on
 * by default. Those are its choices, and a dependency's defaults are not this contract: a rung whose
 * behaviour moves when the library upgrades reports a tolerance nobody asked for — the accident D14
 * exists to prevent, measured. So every switch the parse depends on is written here. The ones that
 * are wanted are written down as wanted: `wrapArrays` (a record under a declared list is one item),
 * `escapes: 'json'` (the one setting whose rule is also the line channel's rule, ISSUES I-41), and
 * `locate`, which is a switch of NObj's own rather than a constant — see {@link NObjOptions.locate}.
 * `onMultiple` and `onDiscard` only mean something once `locate` is on, so they are stated here too:
 * the best-fitting fragment wins, and text given up along the way is reported, never swallowed.
 * `coerceTypes` and `additionalProperties` are written at the value the library already defaults to:
 * they are not new behaviour, they are the two that were being inherited unspoken, and an unspoken
 * default is the one an upgrade can move without touching a line here (ISSUES I-40).
 */
const REPAIR_BASE: LibRepairOptions
  & Omit<JsonRepairOptions, 'keyMatching' | 'stringCaptureStrategy' | 'locate' | 'emptyValue'> = {
    literals: false,
    wrapArrays: true,
    dangling: true,
    escapes: 'json',
    unescapedQuotes: 'keep',
    comments: false,
    coerceTypes: true,
    additionalProperties: true,
    onMultiple: 'best',
    onDiscard: 'report',
  }

export function jsonRepairOptionsOf(
  options: ResolvedNObjOptions,
  aliases: Record<string, readonly string[]> = {}
): JsonRepairOptions {
  const forms = options.keyNameForms
  return {
    ...REPAIR_BASE,
    keyMatching: {
      forms: KEY_NAME_FORMS.filter((form) => form !== 'displayName' && forms[form]) as ('case' | 'separators')[],
      separators: KEY_SEPARATORS,
      aliases,
    },
    stringCaptureStrategy: options.boundaries === 'any-field-line' ? 'conservative' : 'aggressive',
    locate: options.locate,
    // Our `emptyValue` travels: the rung used to leave it unspoken, so `V:` respected the switch while
    // `{ V: }` always answered "" — the channel deciding the semantics (ruling D26).
    emptyValue: REPAIR_EMPTY_VALUE[options.emptyValue],
    // `markers` is deliberately not mapped: the repair rung is handed the raw text, and its own
    // switch for text around a document is `locate` — which reports what it discarded as
    // `json_text_dropped`. The two channels each report the wrapper they removed (ruling D14).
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
