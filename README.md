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

> **Status: this package holds the only maintained implementation.** The reader (`NObjParseNext`), the adjustment layer (`adjustNObjValue`) and the writer (`stringifyNObj`) all live here; `@isdk/ai-tool-agent` now depends on this package (`structured-text-format.ts` imports `NObjParseNext` from `@isdk/nobj`) and its 892-line copy has been deleted, leaving a one-line re-export at the old path. The second implementation (`py/nobj_core.py` in `@isdk/nobj-conformance`) **follows the rulings, not the JavaScript code**: it stays independent, and a change to it must cite a ruling (D1–D9 / an ISSUES entry), never "the JS does it this way" — that package's `test/second-impl.test.ts` keeps it passing every graded `core-0.1` case.
> Conformance: the JS reference and the independently written `nobj-py` agree on **every graded case — 0 divergences**. Counts (cases, profiles, probes, coverage of the cross-implementation intersection) live in the generated `conformance/REPORT.md` / `REPORT.json`; run `pnpm run conformance:all` to regenerate and `pnpm run conformance:stats` for the corpus distribution. Open rulings are logged in `OPEN-QUESTIONS.md` of `@isdk/nobj-conformance` (the criteria live there); open items in this repository's `conformance/ISSUES.md` — that file holds **open** issues plus an index of closed ones, because a fixed defect belongs in its commit message, not in a ledger.
> Migration plan: `packages/ai-tool-agent/nobj-extract-plan.cn.md`. **Not published to npm yet** (publishing is a public disclosure and must follow the first patent filing).

## Conformance profiles

- **`core-0.1`** — the minimal interoperable subset: `Key: value` lines (the separator is `:` U+003A **or** fullwidth `：` U+FF1A, D7), indentation-nested objects, `- ` arrays, `- -` nested arrays, scalar coercion (`string/integer/number/boolean/null`) where a declared type always wins over guessing, quote stripping, indentation-based multi-line strings, CJK keys and values. Adjudicated rules belong here: undeclared keys **are kept** (`additionalProperties` defaults to true), a key with no value yields an **absent key** (not `null`, not `""`), inline commas are **not split**, boolean words are **exactly `true`/`false`** (D4), and there is **no type inference at all** (D5). The reader is **total** (D6): a coercion miss hands back the source text and never throws — reporting the type violation belongs to the contract layer, which `core` deliberately does not carry.
- **`full`** (the default, and the production profile) — `core-0.1` + markdown noise, pseudo-JSON noise, **inline array splitting** (`,` `，` `、`), implicit object arrays, explicit `additionalProperties`/`patternProperties`, dropped-key diagnostics, the empty-value switch, **unconstrained inference** (D5: object → array → string, all-or-nothing), natural-language and **CJK boolean words** (`是/否/启用/禁用/…`, D4), `oneOf/anyOf`, `x-sep`, and **`skipDirectives` (`$source` and friends)**. Contract fields live in `full`: **`core` carries no ISDK contract semantics**, which is what lets third parties implement it independently.

Implementations must declare their profile; cases outside it are reported as `skipped`, never as failures.

**Grammar is tier-independent; tolerance is not** (adjudicated in `ISSUES` I-21). What counts as a field
label — multi-word labels (`Official language`), CJK colons (`首都：柏林`), emphasis or quotes around a
label (`**Capital**:`, `"Capital":`), list/header prefixes (`- Capital:`, `## Capital:`), and the
prose it must not mistake for a key (`14:30`, `http://…`, `Capital:Berlin` when the key is undeclared) —
is core semantics, so a minimal implementation has to reproduce it. Cleaning markdown, extracting ```
fences, repairing pseudo-JSON and folding key-name variants are `full` features, switched off by
default on `core-0.1` so that core text comes back byte-verbatim.

### Tolerance switches

Five concrete switches, no presets and no bundle to guess through:

| switch | values | `core-0.1` default | `full` default |
| --- | --- | --- | --- |
| `keyNames` | `literal` \| `normalized` | `literal` | `normalized` |
| `boundaries` | `declared-only` \| `any-field-line` | `declared-only` | `declared-only` |
| `fences` | `extract` \| `off` | `off` | `extract` |
| `emphasis` | `keep` \| `unwrap-lines` | `keep` | `unwrap-lines` |
| `pseudoJson` | `repair` \| `off` | `off` | `repair` |

`resolveOptions()` fills every one of them once, at the public entry point, and the resolved object is
what the recursion reads (`resolveOptions` is idempotent, pinned by `test/nobj-defaults.test.ts`).
`normalized` accepts the canonical key **and** the declared display name (`name`), with case, `_` / `-`
/ spaces and camelCase folded; it never expands abbreviations — that would be guessing.
`emphasis: 'unwrap-lines'` is conservative by construction: only a whole-line wrapper or an emphasized
label is rewritten, so `about **68 million** people` keeps its content.
`pseudoJson` routes JSON-looking text to `@isdk/json-repair`; the options handed to that library are
produced by `jsonRepairOptionsOf()`, which maps the two switches that have an exact counterpart
(`keyNames` → `keyMatching`, `boundaries` → `stringCaptureStrategy`). NObj's own option object is **not**
passed through — the names do not overlap, and doing so silently meant "all json-repair defaults"
(`ISSUES` I-24). Where a benchmark conclusion depends on that dependency, the pinned version is printed
next to the number.

A backslash means the same thing in both channels (ruling D15): it is **content**, and only a value
wrapped in one pair of quotes decodes the escapes strict JSON defines (`\" \\ \/ \b \f \n \r \t \uXXXX`).
So `note: C:\Users` keeps its backslash, `note: "a\nb"` gains the newline the writer meant, and
`note: "a\qb"` keeps a backslash nothing defines. The pseudo-JSON channel is handed `escapes: 'json'`
for exactly that reason; `'json5'` deletes the backslash of a path or a regular expression, and `'raw'`
would un-decode `"a\nb"`, so the same escape would mean one thing in valid JSON and another in text one
comma off. The one backslash that is not content is the one that hid a separator from an `x-sep` or
implicit comma split: it is gone once the split is done (`L: a\;b;c` → `['a;b','c']`).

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

Key `options`: `profile` (`'core-0.1' | 'full'`, default `full`), `emptyValue` (`drop | null | raw | byType`, default `drop`, ignored on core), `skipDirectives` (default `['$source']`), `onDiagnostic` (fires when `additionalProperties: false` drops an undeclared key; never on core), plus the five tolerance switches above.

The grammar and matching helpers are public, because a second implementation has to reproduce them and
tooling wants them: `fieldLabelOfLine` / `lineLooksLikeField` ("is this line a field?", `field-label.ts`),
`normalizeKeyName` / `keyPatternsOf` / `isKeyMatch` ("which property is this label?", `key-matching.ts`),
`removeMarkdown` ("text hygiene", `markdown.ts`), and `jsonRepairOptionsOf`. Each question owns one
file; `nobj-parse.ts` only sequences them.

There is also `fillMissing` (default `false`, but `true` inside `stringifyNObj`: in a non-`drop` mode a declared property the value lacks is written in its empty form). Reading never fills, and an empty container is never filled. The default writer shape is the core one: nested arrays as `- - a1`, and an `x-sep` array as one separator-separated line with separators inside values escaped.

**Round-trip property**: `parse(stringify(parse(text))) === parse(text)` holds for every graded read case in the conformance corpus — `core` and `full` alike, including the cases whose schema declares no properties — with no exception list (`test/nobj-roundtrip.test.ts`; how many such cases exist today: `pnpm run conformance:stats`). The writer builds on `textify` (`@isdk/ai-tool`), using its `nestedArrayStyle` and `TextifyRawText` (both default-compatible).

Passing `undefined` or `{}` as `schema` is the "infer it from the text" loose mode: the two are the **same shape** (D5), and inference only happens on `full`, all-or-nothing and ordered — object if every line carries a key, else array if every line carries a list marker, else the text stays a string. On `core-0.1` neither shape infers anything. The word lists that `full` guesses with are exported constants (`CORE_TRUE_WORDS`, `FULL_EXTRA_*_WORDS`) so a third-party implementer can see exactly what `core` does not ask them to implement.

Adjudicated semantics: `OPEN-QUESTIONS.md` of `@isdk/nobj-conformance`.

## Running conformance

```bash
pnpm install
pnpm run conformance       # corpus check → reference impl (vitest) → Python 2nd impl → divergence report
pnpm run conformance:all   # same, skipping the corpus-generation check (the fast full run after a src change)
pnpm run conformance:stats # corpus distribution: cases, profiles, kinds, probes, CJK definition, fingerprint
pnpm run conformance:validate # is the corpus itself well-formed (typo'd options, cases that assert nothing)
```

| What | Where |
| --- | --- |
| Normative example files (human + machine) | `examples/nobj/` in `@isdk/nobj-conformance` |
| Corpus (case files; `20-doc-examples.json` alone is generated from its `examples/nobj/` — `pnpm run examples:check`) | `cases/` in `@isdk/nobj-conformance` |
| Reference implementation runner | `conformance/conformance.test.ts` (vitest; loads the heavy dependency chain that plain tsx cannot) |
| Second, independently written implementation (core only) | `py/nobj_core.py` in `@isdk/nobj-conformance` |
| Divergence report (the only place conformance counts are written) | `conformance/REPORT.md` |
| Corpus distribution / definitions | `pnpm run conformance:stats` (`src/stats.ts` in `@isdk/nobj-conformance`) |
| Implementation notes (recursive descent, anchor slicing) | `guides/nobj-parse.cn.md` |
| Adjudication ledger (criteria package) and open-issues ledger with an index into commits (here) | `OPEN-QUESTIONS.md` in `@isdk/nobj-conformance`, `conformance/ISSUES.md` |

## Benchmarks (two directions, both judge-free)

The reader and the model are separate problems, so they are measured separately, in directories named
for the direction:

| Directory | Question | How |
| --- | --- | --- |
| `bench/model-read/` | can a model **read** serialized structure? (format, nesting depth, key naming, question wording, model size, language) | `npx tsx bench/model-read/collect.mts …` → `analyze.mts` (Wilson CI + paired McNemar, `--rescore=1` after any scorer change) |
| `bench/model-write/` | can our reader recover what a model **wrote**? (fences, pseudo-JSON, hazards, value boundaries, continuation conventions) | `npx tsx bench/model-write/collect.mts …` records model output once, then `report.mts` / `probes/reader-option-ablation.mts` re-score the _same_ rows offline |

Both are judge-free (gold spans, not model votes), record their condition in every output row, and keep
a bug ledger (`bench/*/README.md`, `bench/model-read/RESULTS.md`) because several conclusions were produced by benchmark
bugs rather than by models. Numbers that depend on `@isdk/json-repair` print the dependency version next
to them — a dependency fix reversed one conclusion (I-22). Two protocol clauses come straight out of
these runs: **one value per line**, and when continuation is unavoidable, **two-space indentation**
(4 spaces and tab are reproduced as _no_ indentation by small models, which deletes the signal).

## Relation to the paper

The A2 paper makes three claims, listed in `paper/README.md`: **C1** structured expression changes how accurately a
model reads; **C2** there is a measurable frontier for how much output formatting we can stop demanding
(`bench/tolerance/`); **C3** key names can be loosened while staying parseable (same directory: key compliance, plus
recall scored both with and without key-name normalization). This package _is_ the artifact: every number in the
paper comes from the commands above or from `bench/*/README.md`.
The conformance suite, `nobj-py` and the round-trip property are engineering insurance, **not the paper claim**:
they grade implementations, and this suite has never once graded a model.
