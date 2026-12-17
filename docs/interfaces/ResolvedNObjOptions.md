[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / ResolvedNObjOptions

# Interface: ResolvedNObjOptions

Defined in: [options.ts:364](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L364)

Options after defaults are applied: every switch is present, so downstream code reads fields
instead of re-deriving defaults. `resolveOptions` is applied ONCE per public entry point and the
result is threaded through the recursion; applying it to an already-resolved object is a no-op.

The default profile is `full` (the production profile). `core-0.1` is opt-in, for checking that a
behaviour is one a minimal third-party implementation must reproduce.

## Extends

- [`NObjOptions`](NObjOptions.md)

## Properties

### boundaries

> **boundaries**: [`FieldValueBoundaryMode`](../type-aliases/FieldValueBoundaryMode.md)

Defined in: [options.ts:377](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L377)

What ends a string value: the next line that is **key-shaped at the same indent** (ruling D11
grammar, D17 boundary), whatever that key is declared as.
`any-field-line` (default): an undeclared key-shaped line ends the value above it; whether its
key reaches the result is the schema's decision (`additionalProperties`), a separate question.
`declared-only` (compatibility arm): only declared keys break a value, so an undeclared field is
glued onto the previous value. Kept reachable and observable (D13), not the default (D17).

#### Overrides

[`NObjOptions`](NObjOptions.md).[`boundaries`](NObjOptions.md#boundaries)

***

### correctKeyIndent

> **correctKeyIndent**: `boolean`

Defined in: [options.ts:383](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L383)

Whether a key the Schema declares, written at an indent that is not its level's, is corrected:
the line becomes a field of that level instead of continuation text of the value above it (I-38).

Fixed whatever this switch says: an indent unit is one character, so a tab is one unit and tabs
may be mixed with spaces; and a value ends at the next key-shaped line **at the same indent**
(ruling D17), which is exactly why a sibling one space off is continuation text and not a field.

The correction is guarded, because a deeper line under a string genuinely is its continuation:
a host the Schema declares as `object`/`array` keeps its deeper lines (that is nesting, not a
mistake); for any other host, a key that also appears at its own indent is left where the text
put it, since the text already gave that field a home. A key the Schema does not declare is
never re-adopted, and nothing crosses a level.

`full` only, default `false`: it is a tolerance, and a cheap one. Measured on recorded model output
(`bench/model-write/probes/reader-option-ablation.mts` in `@isdk/nobj-paper`), turning it on moves
field recall by 0 at both sizes: what it buys is the report below, not the recall. `core-0.1`
carries no such switch. Deliberately not mapped into `@isdk/json-repair` — the JSON channel reads
no structure from indentation (ruling D14 asks for a mapping or a statement; this is the statement).

#### Overrides

[`NObjOptions`](NObjOptions.md).[`correctKeyIndent`](NObjOptions.md#correctkeyindent)

***

### emphasis

> **emphasis**: [`MarkdownEmphasisMode`](../type-aliases/MarkdownEmphasisMode.md)

Defined in: [options.ts:379](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L379)

What to do with `**bold**` / `_italic_` markers in text. Default: `unwrap-lines` on `full`, `keep` on `core-0.1`.

#### Overrides

[`NObjOptions`](NObjOptions.md).[`emphasis`](NObjOptions.md#emphasis)

***

### emptyValue

> **emptyValue**: [`EmptyValueMode`](../type-aliases/EmptyValueMode.md)

Defined in: [options.ts:368](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L368)

How empty values are expressed. Defaults to `'drop'`. Ignored on the core profile.

#### Overrides

[`NObjOptions`](NObjOptions.md).[`emptyValue`](NObjOptions.md#emptyvalue)

***

### fences

> **fences**: [`MarkdownFenceMode`](../type-aliases/MarkdownFenceMode.md)

Defined in: [options.ts:378](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L378)

Whether ``` fence markers may be dropped. Default: `'extract'` on `full`, `'off'` on `core-0.1`.

#### Overrides

[`NObjOptions`](NObjOptions.md).[`fences`](NObjOptions.md#fences)

***

### fillMissing

> **fillMissing**: `boolean`

Defined in: [options.ts:370](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L370)

Materialize declared properties that are absent from the value, expressing them
through `emptyValue`. Only meaningful with `emptyValue` other than `'drop'`
(with `'drop'` there is nothing to write). The reader leaves this off — text that
never mentioned a key must not invent one — the writer turns it on by default.

#### Overrides

[`NObjOptions`](NObjOptions.md).[`fillMissing`](NObjOptions.md#fillmissing)

***

### isCore

> **isCore**: `boolean`

Defined in: [options.ts:367](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L367)

True when `profile === 'core-0.1'`; carried because it is asked for on almost every line.

***

### keyNameForms

> **keyNameForms**: [`ResolvedKeyNames`](../type-aliases/ResolvedKeyNames.md)

Defined in: [options.ts:376](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L376)

`keyNames` resolved to one flag per form. Named apart from the option it resolves because the
resolved shape is not a legal option value: a reader that re-derived it would re-pick a profile
default, and the parser must not do that (same reasoning as `isCore`).

***

### keyNames?

> `optional` **keyNames?**: `boolean` \| [`KeyNameForm`](../type-aliases/KeyNameForm.md) \| readonly [`KeyNameForm`](../type-aliases/KeyNameForm.md)[]

Defined in: [options.ts:255](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L255)

Which spellings of a declared property name the text may use. A SET, not a mode: every
member is one spelling axis, purchasable on its own.

- `'case'` — `COUNTRY` is `Country`.
- `'separators'` — the written word boundary is free, **including its count**: `Official-Language`,
  `Official language`, `Official  language` (a run, a tab, an en dash — the characters are
  [KEY\_SEPARATORS](../variables/KEY_SEPARATORS.md), one closed list for both reading channels). The line-identity grammar
  reads this form too, so a label written with a run is a field line and not a continuation of
  the value above it (ruling D19; the closed set is why `\s` is not the answer — NBSP and an
  ideographic space are content unless the list says otherwise). camelCase writes that boundary as
  a letter-case change, so it is only reached together with `'case'`.
- `'displayName'` — the `name` the Schema declares for a property is a spelling of it, in both
  directions: the reader binds it, the writer emits it.

`false` is the empty set (the canonical key, byte for byte), `true` is every member, a bare
member is a one-member set. Default: `['displayName']` on `core-0.1` — the name in the text is
the name the Schema prints, and nothing else may differ, which is what keeps a minimal core
implementation byte-predictable — and every member on `full` (ruling I-32).

#### Inherited from

[`NObjOptions`](NObjOptions.md).[`keyNames`](NObjOptions.md#keynames)

***

### locate

> **locate**: `boolean`

Defined in: [options.ts:381](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L381)

Whether the pseudo-JSON rung may find the JSON **inside** the text instead of reading the text
as one JSON document: prose and `---` wrappers around the document are dropped and reported
(`onDiagnostic`, code `json_text_dropped`), and rival fragments are ranked by Schema fit.
The name is the library's (`@isdk/json-repair`), so the same switch reads the same way on both
sides of the boundary (ruling D14).

It also widens the gate: with `false` only text that is itself bracket-delimited reaches the
rung; with `true`, text whose **document body** is bracket-delimited once the chatter lines
around it are ignored does too. A line-channel text that merely mentions brackets
(`note: see {foo}`) never opens the gate either way.
Default: `true` on `full`, `false` on `core-0.1`.

#### Overrides

[`NObjOptions`](NObjOptions.md).[`locate`](NObjOptions.md#locate)

***

### markers

> **markers**: [`DocMarkerMode`](../type-aliases/DocMarkerMode.md)

Defined in: [options.ts:382](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L382)

Whether a whole line that is document furniture — a rule (`---`, `***`, `___`, `- - -`), a
document end (`...`), or a rule naming a readable format (`--- yaml`) — is skipped or taken as
text. Ruling D16. `full` skips and reports `noise_skipped`; `core-0.1` keeps the bytes, because
a minimal implementation does no markdown hygiene (the line ruling D9/D13/D15 draw).

A skipped marker never ends a block: the lines after it still belong to the document. Ending the
block instead deletes the text after the rule, which is the failure D2's value fidelity forbids.

#### Overrides

[`NObjOptions`](NObjOptions.md).[`markers`](NObjOptions.md#markers)

***

### onDiagnostic?

> `optional` **onDiagnostic?**: (`d`) => `void`

Defined in: [options.ts:226](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L226)

Diagnostic sink. Ignored on the core profile.

#### Parameters

##### d

[`NObjDiagnostic`](../type-aliases/NObjDiagnostic.md)

#### Returns

`void`

#### Inherited from

[`NObjOptions`](NObjOptions.md).[`onDiagnostic`](NObjOptions.md#ondiagnostic)

***

### profile

> **profile**: [`NObjProfile`](../type-aliases/NObjProfile.md)

Defined in: [options.ts:365](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L365)

Conformance profile. Defaults to `'full'`; `'core-0.1'` restricts behaviour to the core subset.

#### Overrides

[`NObjOptions`](NObjOptions.md).[`profile`](NObjOptions.md#profile)

***

### pseudoJson

> **pseudoJson**: [`PseudoJsonRepairMode`](../type-aliases/PseudoJsonRepairMode.md)

Defined in: [options.ts:380](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L380)

Whether JSON-looking text goes through the repair path. Default: `'repair'` on `full`, `'off'` on `core-0.1`.

#### Overrides

[`NObjOptions`](NObjOptions.md).[`pseudoJson`](NObjOptions.md#pseudojson)

***

### raiseError?

> `optional` **raiseError?**: `boolean`

Defined in: [options.ts:218](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L218)

If true, the parser may throw on certain failures (currently not fully implemented).

#### Inherited from

[`NObjOptions`](NObjOptions.md).[`raiseError`](NObjOptions.md#raiseerror)

***

### skipDirectives

> **skipDirectives**: `string`[]

Defined in: [options.ts:369](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L369)

Directives that mark a property as contract-internal. Defaults to `['$source']`.

#### Overrides

[`NObjOptions`](NObjOptions.md).[`skipDirectives`](NObjOptions.md#skipdirectives)
