**@isdk/nobj**

***

# @isdk/nobj

**NObj: a way to write JSON _values_ as text — plus the engine that reads, adjusts and writes it.**

The name describes the labels, not the syntax: a field is addressed by the words the content itself uses
(`Name`, `官方语言`), while line position and indentation carry the structure. It is not natural-language
prose, and it is not a schema language.

**What this package operates on**: JSON **values**. The text looks like this:

```
Name: Alice
Age: 30
Tags:
  - coding
  - typescript
```

Values may be scalars, arrays, nested objects; multi-line strings continue by indentation, arrays use `- `, nested arrays `- -`.

A **JSON Schema is a parameter, never the content**: it drives key names and display names (`name`), type coercion, nesting, how much sloppiness to tolerate, and profile behaviour. Keys declared in the schema but absent from the text are not invented by the reader.

This package deliberately does **not** textualize a JSON Schema (schemas are not the content), and does **not** enforce a contract (missing `required`, type violations — the reader only does its best; judging belongs to the layer above).

License: **Apache-2.0** (`LICENSE`); every source file carries `SPDX-License-Identifier: Apache-2.0`.

> **Status: this package holds the only maintained implementation.** The reader (`NObjParseNext`), the
> adjustment layer (`adjustNObjValue`) and the writer (`stringifyNObj`) all live here;
> `@isdk/ai-tool-agent` now depends on this package (`structured-text-format.ts` imports `NObjParseNext`
> from `@isdk/nobj`) and its 892-line copy has been deleted, leaving a one-line re-export at the old path.
> The second implementation (`criteria/py/nobj_core.py` in `@isdk/nobj-paper`) **follows the rulings, not the
> JavaScript code**: it stays independent, and a change to it must cite a ruling (`D<n>` in
> `OPEN-QUESTIONS.md`), never "the JS does it this way".
>
> **The criteria, the measurements and the manuscript are a separate repository: `@isdk/nobj-paper`.** It
> judges this package the way a user gets it — as an installed dependency through these entry points. Its
> generated `results/REPORT.md` is the only place conformance counts are written; nothing here restates
> them, because a count copied into prose is a number that goes stale in silence.
>
> Migration plan: `packages/ai-tool-agent/nobj-extract-plan.cn.md`. **Not published to npm yet**
> (publishing is a public disclosure and must follow the first patent filing).

## Conformance profiles

- **`core-0.1`** — the minimal interoperable subset: `Key: value` lines (the separator is `:` U+003A **or** fullwidth `：` U+FF1A, D7), indentation-nested objects, `- ` arrays, `- -` nested arrays, scalar coercion (`string/integer/number/boolean/null`) where a declared type always wins over guessing, quote stripping, indentation-based multi-line strings, CJK keys and values. Adjudicated rules belong here: undeclared keys **are kept** (`additionalProperties` defaults to true), a key with no value yields an **absent key** (not `null`, not `""`), inline commas are **not split**, boolean words are **exactly `true`/`false`** (D4), and there is **no type inference at all** (D5). The reader is **total** (D6): a coercion miss hands back the source text and never throws — reporting the type violation belongs to the contract layer, which `core` deliberately does not carry.
- **`full`** (the default, and the production profile) — `core-0.1` + markdown noise, pseudo-JSON noise, **inline array splitting** (`,` `，` `、`), implicit object arrays, explicit `additionalProperties`/`patternProperties`, dropped-key diagnostics, the empty-value switch, **unconstrained inference** (D5: object → array → string, all-or-nothing), natural-language and **CJK boolean words** (`是/否/启用/禁用/…`, D4), `oneOf/anyOf`, `x-sep`, and **`skipDirectives` (`$source` and friends)**. Contract fields live in `full`: **`core` carries no ISDK contract semantics**, which is what lets third parties implement it independently.

Implementations must declare their profile; cases outside it are reported as `skipped`, never as failures.

**Grammar is tier-independent; tolerance is not** (ruling D11 in the criteria's ledger, `criteria/OPEN-QUESTIONS.md`). What counts as a field
label — multi-word labels (`Official language`), CJK colons (`首都：柏林`), emphasis or quotes around a
label (`**Capital**:`, `"Capital":`), list/header prefixes (`- Capital:`, `## Capital:`), and the
prose it must not mistake for a key (`14:30`, `http://…`, `Capital:Berlin` when the key is undeclared) —
is core semantics, so a minimal implementation has to reproduce it. Cleaning markdown, extracting ```
fences, repairing pseudo-JSON and folding key-name spellings are `full` features, switched off by
default on `core-0.1` so that core text comes back byte-verbatim.

### Tolerance switches

Eight concrete switches, no presets and no bundle to guess through:

| switch | values | `core-0.1` default | `full` default |
| --- | --- | --- | --- |
| `keyNames` | `false` \| `true` \| any set of `'case'` / `'separators'` / `'displayName'` | `['displayName']` | every form |
| `boundaries` | `declared-only` \| `any-field-line` | `any-field-line` | `any-field-line` |
| `fences` | `extract` \| `off` | `off` | `extract` |
| `emphasis` | `keep` \| `unwrap-lines` | `keep` | `unwrap-lines` |
| `pseudoJson` | `repair` \| `off` | `off` | `repair` |
| `locate` | `true` \| `false` | `false` | `true` |
| `markers` | `skip` \| `keep` | `keep` | `skip` |
| `correctKeyIndent` | `true` \| `false` | `false` (no such switch) | `false` |

`resolveOptions()` fills every one of them once, at the public entry point, and the resolved object is
what the recursion reads (`resolveOptions` is idempotent, pinned by `test/nobj-defaults.test.ts`).
`boundaries` is the one rule that is **grammar, not tolerance**: a value ends at the next line that is
key-shaped at the same indent, whatever that key is declared as, and both profiles use it (ruling D17);
`declared-only` remains selectable on `full` as the compatibility arm.
`keyNames` is a **set of spelling forms**, not a mode (ruling D18): `case` ignores letter case
(`COUNTRY` ≡ `Country`); `separators` ignores the written word boundary (`official_language` ≡
`official-language` ≡ `official language`, over the characters named by the exported
`KEY_SEPARATORS` — space, tab, `_`, `-`, `–`, `—`; a `.` is content); `displayName` makes the `name`
a property declares a spelling of it, **in both directions** — the reader binds it and the writer
emits it, so `Capital city: Berlin` round-trips to `{capital:"Berlin"}` on every tier. The canonical
key stays legal whenever its alias does; nothing expands abbreviations — that would be guessing.
camelCase is where two forms meet: it writes the boundary as a letter-case change, so
`officialLanguage` ≡ `official_language` needs `case` **and** `separators`. The tiers are defaults
over these forms, so `core-0.1` is byte-strict about spelling while still reading the names its
schemas print, and `false` is the empty set: the canonical key, byte for byte.
The **count** of the boundary belongs to that form too (ruling D19), and the form reaches the line
grammar: with `separators` on, `Official  language: Italian` is a field line (it ends the value above
it and is discovered as its own key, label as written); with it off, a label takes exactly one space,
so those same bytes are continuation text — the corpus pins both readings: `kn-form-run-028`/`029`
with the form bought, `fl-017`/`fl-018` on `core-0.1` without it. NBSP, an ideographic space and a newline are not boundaries either
way: `KEY_SEPARATORS` is a closed list, not `\s`.
`emphasis: 'unwrap-lines'` is conservative by construction: only a whole-line wrapper or an emphasized
label is rewritten, so `about **68 million** people` keeps its content.
`pseudoJson` routes JSON-looking text to `@isdk/json-repair`; the options handed to that library are
produced by `jsonRepairOptionsOf()`, which maps the switches that have an exact counterpart
(`keyNames` → `keyMatching` as an explicit `{ forms, separators, aliases }` spec, `boundaries` →
`stringCaptureStrategy`, `locate` → `locate`) and states the rest. NObj's own
option object is **not** passed through — the names do not overlap, and doing so silently meant "all
json-repair defaults" (ruling D14). Passing the form set and NObj's separator characters, rather than
`keyMatching: true`, is what keeps the two channels reading one document the same way. Where a benchmark conclusion depends on that dependency, the
pinned version is printed next to the number.
`locate: true` lets that rung **find** the JSON inside the text instead of reading the text as one
document: `---\n{capital: Berlin}\n...` and `{"capital":"Berlin"}\nHope this helps` are read as the
document plus wrapper, and what was thrown away is reported (`onDiagnostic`, code `json_text_dropped`).
A member dropped because the Schema forbids undeclared keys is not wrapper text: it is reported as
`dropped_key { key, line }`, the same record the line parser gives for the same violation.
It also widens the gate: text whose document body is bracket-delimited once the lines around it are
ignored reaches the rung. A line-channel text that merely mentions brackets (`note: see {foo}`) stays
in the line channel, and `fences: 'off'` still keeps fence markers as text — locating does not undo a
switch the caller turned off.

A write the output never finished reaches this rung too (ruling D28). Text that opens a bracket at the
start of its body and never closes it is a document a token limit cut, and deciding that by **quote-aware
bracket balance** (the same scan the dependency uses) is what keeps bracketed line text out: `[1] First
item\n[2] Second item`, `[Note]: see below` and `Tags: [a, b` stay in the line channel, because their
brackets balance or open inside a value. `{ A: x, B:` reads `{ A: 'x' }`: the member the cut left behind
is **not** filled in under any `emptyValue` mode — the model never named an empty member — and the cut is
reported (`onDiagnostic`, code `output_truncated`, with the line it stopped at, the members the cut
created, and the tail text the repair dropped). A fence the output never closed is the same event: only a
fence path that produced a value ends the run.

`markers: 'skip'` (ruling D16) names what a line **is** once, before parsing: a field, a list item,
document furniture, or continuation text. Furniture is a whole line of `---` / `***` / `___` / `- - -`, a
YAML document end (`...`), or a rule with a format name after it (`--- yaml`). A furniture line is
skipped and reported (`onDiagnostic`, code `noise_skipped`) — it is **not** a block boundary, so the text
after it is still part of the document (treating it as one deleted that text). `--- yaml` is furniture
only when the tag names a format whose body is `key: value` shaped _and_ the label under it is a key the
schema declares: `--- 以下是正文`, `--- python`, and a `--- yaml` above prose are kept as text. On
`core-0.1` the classification is off and the bytes stay, which is where the second implementation already
was. Measured on recorded model output, `markers` is recall-neutral (0 on both sizes) — it buys value
fidelity and a spec a minimal implementation can follow, not recall.

`correctKeyIndent` (ruling D20) is the tolerance for a key the schema declares, written at an indent
that is not its level's. The rule under it has no switch: an indent unit is **one character** (a tab is
one unit), a level's indent is that of its first key site, and a value ends at the next key-shaped line
at that same indent (ruling D17) — so a sibling one space off is continuation text of the value above
it, and a scalar value throws those bytes away. With the switch on, such a line is re-adopted as the
field its schema declares, except when the host is an `object`/`array` (deeper lines there are nesting)
or the same key also sits at its level's indent (the text already gave that field a home). Off by
default on both tiers, and `core-0.1` carries no such switch; the line is reported either way
(`onDiagnostic`, code `indent_mismatch`, carrying `fixed` and the reason), and a ragged list **item** is
reported and never rebuilt — no declared name vouches for it. It is deliberately not mapped into
`@isdk/json-repair`: that channel reads no structure from indentation (ruling D14 asks for a mapping or
a statement; this is the statement).

A backslash means the same thing in both channels (ruling D15): it is **content**, and only a value
wrapped in one pair of quotes decodes the escapes strict JSON defines (`\" \\ \/ \b \f \n \r \t \uXXXX`).
So `note: C:\Users` keeps its backslash, `note: "a\nb"` gains the newline the writer meant, and
`note: "a\qb"` keeps a backslash nothing defines. The pseudo-JSON channel is handed `escapes: 'json'`
for exactly that reason; `'json5'` deletes the backslash of a path or a regular expression, and `'raw'`
would un-decode `"a\nb"`, so the same escape would mean one thing in valid JSON and another in text one
comma off. The one backslash that is not content is the one that hid a separator from an `x-sep` or
implicit comma split: it is gone once the split is done (`L: a\;b;c` → `['a;b','c']`).

A declared `integer`/`number` reads the number a value **leads with** (ruling D21): `Count: 42 apples`
→ `42`, `N: 3.5 kg` → `3.5`, and the multi-line value `1\nB: 2` → `1`. That is a conversion, not a
miss — what D6 calls a miss is a value that is not a number where the number should be (`N: 三点` stays
text). Converting costs text, so the cost is stated (`onDiagnostic`, code `number_truncated`, with the
value as written, what was returned and what was dropped). One route into it is ruling D20: a field
written off its level's indent becomes continuation text of the value above, so under `type: integer`
the dropped text is a whole key and its value — the two reports name the same line, and together they
say where the field went.

## API

Three layers, one option surface (`NObjOptions`) — so reading and writing cannot drift into two vocabularies:

```ts
import { NObjParseNext, adjustNObjValue, stringifyNObj, pruneEmptyValues } from '@isdk/nobj'

const schema = {
  type: 'object',
  properties: { Name: { type: 'string' }, Tags: { type: 'array', items: { type: 'string' } } },
}

const value = await NObjParseNext('Name: 张三\nTags:\n  - a\n  - b', schema, { profile: 'full' })
// { Name: '张三', Tags: ['a', 'b'] }

stringifyNObj(value, schema)
adjustNObjValue(value, schema, { emptyValue: 'byType' })
pruneEmptyValues(value, { maxDepth: 3 })
```

| Function | Direction | Notes |
| --- | --- | --- |
| `NObjParseNext(text, schema?, options?)` | text → value | schema-guided recursive descent |
| `adjustNObjValue(value, schema?, options?)` | value → value | the **low level**: `emptyValue` and skip directives become concrete data here; both directions call it |
| `stringifyNObj(value, schema?, options?)` | value → text | thin wrapper over `textify` (`@isdk/ai-tool`); defaults `objectPrefix:''` / `arrayPrefix:'-'` / `indent:2` / `inlineStyle:'never'` / `stringQuoting:'auto'`, all overridable |
| `pruneEmptyValues(value, options?)` | value → value | helper: drop `''` / `[]` / `{}` (optionally `null` / `0` / `false`), with recursion-depth control |

Key `options`: `profile` (`'core-0.1' | 'full'`, default `full`), `emptyValue` (`drop | null | raw | byType`, default `drop`, ignored on core), `skipDirectives` (default `['$source']`), plus the six tolerance switches above `emptyValue` settles a member the model named and left empty the same way on both channels -- `V:` and `{ V: }` give one answer, and the reader does not overrule `null` because the declared type forbids it: the contract layer reports that (ruling D26). `byType` fills each member with the empty shape its declared type implies -- `string` `""`, `array` `[]`, `object` `{}`, boolean/number fall back to drop -- on either channel, because the repair library names the members it settled instead of guessing at them (ruling D27).

`onDiagnostic` is where every tolerance the reader spent is recorded (never on core, where the contract layer owns reporting): `dropped_key` (a key the Schema forbids, reported under one name on either channel), `json_text_dropped` (the wrapper the pseudo-JSON rung threw away), `noise_skipped` (a document rule it stepped over), `indent_mismatch` (a declared label at another level, whether or not it was corrected), `number_truncated` (the text a numeric conversion did not use, D21), `candidate_choice` (which `oneOf`/`anyOf` alternative won and on what ground — `key_lines` / `markers` / `scalar` matched, `null_word` / `string_fallback` / `no_candidate` did not, D23), `null_from_text` (the text a declared `type: 'null'` replaced with nothing, D23), `invalid_escape` (a backslash inside a quoted value that strict JSON defines no escape for — kept byte for byte under D15, and recorded on both channels under one name, D25) and `output_truncated` (a write that stopped mid-document: the line it stopped at, the members the cut created, and the tail text the repair dropped — a member the cut created is not filled in under any `emptyValue` mode, D28). A tolerance nobody can see is not an implementation; that is the rule these codes exist to keep.

The grammar and matching helpers are public, because a second implementation has to reproduce them and
tooling wants them: `fieldLabelOfLine` / `lineLooksLikeField` ("is this line a field?", `field-label.ts`),
`normalizeKeyName` / `keyPatternsOf` / `isKeyMatch` ("which property is this label?", `key-matching.ts`),
`removeMarkdown` ("text hygiene", `markdown.ts`), and `jsonRepairOptionsOf`. Each question owns one
file; `nobj-parse.ts` only sequences them.

There is also `fillMissing` (default `false`, but `true` inside `stringifyNObj`: in a non-`drop` mode a declared property the value lacks is written in its empty form). Reading never fills, and an empty container is never filled. The default writer shape is the core one: nested arrays as `- - a1`, and an `x-sep` array as one separator-separated line with separators inside values escaped.

**Round-trip property**: `parse(stringify(parse(text))) === parse(text)` holds for every graded read case
in the conformance corpus — `core` and `full` alike, including the cases whose schema declares no
properties — with no exception list. It is asserted where the corpus is: `runner/roundtrip.test.ts` in
`@isdk/nobj-paper`; `pnpm --filter @isdk/nobj-paper stats` there says how many graded cases that is
today. The writer builds on `textify` (`@isdk/ai-tool`), using its `nestedArrayStyle` and `TextifyRawText`
(both default-compatible).

Passing `undefined` or `{}` as `schema` is the "infer it from the text" loose mode: the two are the **same shape** (D5), and inference only happens on `full`, all-or-nothing and ordered — object if every line carries a key, else array if every line carries a list marker, else the text stays a string. On `core-0.1` neither shape infers anything. The word lists that `full` guesses with are exported constants (`CORE_TRUE_WORDS`, `FULL_EXTRA_*_WORDS`) so a third-party implementer can see exactly what `core` does not ask them to implement.

Adjudicated semantics: `criteria/OPEN-QUESTIONS.md` in `@isdk/nobj-paper`.

## Development

```bash
pnpm install
pnpm run test        # unit and behaviour tests: offline, no model, no network
pnpm run typecheck
pnpm run build       # dist/ (tsup) + docs/ (typedoc markdown)
pnpm run verify      # style + typecheck + test + build, in one go
```

## Where the evidence lives

The evidence repository `@isdk/nobj-paper` lives beside this package in the workspace. The split is not
tidiness: a user of `@isdk/nobj` does not care about a conformance corpus, and a paper's numbers must not
sit where a library edit can quietly change them. The evidence repository runs **this** package as a
dependency, so the thing it measures is the thing that ships. **Only this package is published**: the
criteria are a directory inside the evidence repository (`criteria/`), not a package — they are evidence,
and a third party joins the divergence table through the envelope format and the fingerprint algorithm,
not through `npm install`.

```bash
pnpm --filter @isdk/nobj-paper verify          # criteria tests + gates + conformance chain + typecheck
pnpm --filter @isdk/nobj-paper conformance     # corpus check → this package → nobj-py → divergence report
pnpm --filter @isdk/nobj-paper validate        # is the corpus itself well-formed
pnpm --filter @isdk/nobj-paper stats           # corpus distribution: profiles, kinds, probes, fingerprint
```

| What | Where |
| --- | --- |
| Criteria: corpus, option ladder, rulings, normative examples | `criteria/` in `@isdk/nobj-paper` |
| Second, independently written implementation (core only) | `criteria/py/nobj_core.py` in `@isdk/nobj-paper` |
| Divergence report — the only place conformance counts are written | `results/REPORT.md` in `@isdk/nobj-paper` |
| Round-trip property over the corpus | `runner/roundtrip.test.ts` in `@isdk/nobj-paper` |
| Model measurements (read side, write side, tolerance ladder) | `bench/` in `@isdk/nobj-paper` |
| Manuscript, generated tables, claim gates | `paper/` in `@isdk/nobj-paper` |
| Adjudication ledger of the criteria | `criteria/OPEN-QUESTIONS.md` in `@isdk/nobj-paper` |
| Engineering accounts (open items are not kept in a file; every account was closed with its measurement in the commit that closed it) | `git log --grep='I-<id>' -p` |
| Implementation notes (recursive descent, anchor slicing) | `guides/nobj-parse.cn.md` |

Two protocol clauses come straight out of the measurements (they are the reason the writer behaves the way
it does): **one value per line**, and when continuation is unavoidable, **two-space indentation** — deeper
margins and tabs are reproduced as _no_ indentation by small models, which deletes the nesting signal.

## Relation to the paper

The paper's claims, and the tables each one rests on, are listed in `paper/README.md` of
`@isdk/nobj-paper`: what structured expression does to model reading, what it costs to stop demanding
output formatting, and how far key names can be loosened while staying parseable. Every number in that
paper is produced by a command in that repository, stamped with the commit it was measured against.

The conformance suite, `nobj-py` and the round-trip property are engineering insurance, **not the paper
claim**: they grade implementations, and they have never once graded a model.
