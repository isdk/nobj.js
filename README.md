# @isdk/nobj

**NObj: a way to write JSON *values* as text — plus the engine that reads, adjusts and writes it.**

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

> **Status: this package holds the only implementation.** The reader (`NObjParseNext`), the adjustment layer (`adjustNObjValue`) and the writer (`stringifyNObj`) all live here; `@isdk/ai-tool-agent` now depends on this package (`structured-text-format.ts` imports `NObjParseNext` from `@isdk/nobj`) and its 892-line copy has been deleted, leaving a one-line re-export at the old path.
> Conformance: **88 cases** (54 on `core-0.1`, 34 on `full`; 38 touch CJK text), **0 open probes**, and the JS reference and the independently written `nobj-py` agree on every case it covers — **0 divergences** (`conformance/REPORT.md`).
> Migration plan: `packages/ai-tool-agent/nobj-extract-plan.cn.md`. **Not published to npm yet** (publishing is a public disclosure and must follow the first patent filing).

## Conformance profiles

- **`core-0.1`** — the minimal interoperable subset: `Key: value` lines (the separator is `:` U+003A **or** fullwidth `：` U+FF1A, D7), indentation-nested objects, `- ` arrays, `- -` nested arrays, scalar coercion (`string/integer/number/boolean/null`) where a declared type always wins over guessing, quote stripping, indentation-based multi-line strings, CJK keys and values. Adjudicated rules belong here: undeclared keys **are kept** (`additionalProperties` defaults to true), a key with no value yields an **absent key** (not `null`, not `""`), inline commas are **not split**, boolean words are **exactly `true`/`false`** (D4), and there is **no type inference at all** (D5). The reader is **total** (D6): a coercion miss hands back the source text and never throws — reporting the type violation belongs to the contract layer, which `core` deliberately does not carry.
- **`full`** — `core-0.1` + markdown noise, pseudo-JSON noise, **inline array splitting** (`,` `，` `、`), implicit object arrays, explicit `additionalProperties`/`patternProperties`, dropped-key diagnostics, the empty-value switch, **unconstrained inference** (D5: object → array → string, all-or-nothing), natural-language and **CJK boolean words** (`是/否/启用/禁用/…`, D4), `oneOf/anyOf`, `x-sep`, and **`skipDirectives` (`$source` and friends)**. Contract fields live in `full`: **`core` carries no ISDK contract semantics**, which is what lets third parties implement it independently.

Implementations must declare their profile; cases outside it are reported as `skipped`, never as failures.

## API

Three layers, one option surface (`NObjOptions`) — so reading and writing cannot drift into two vocabularies:

```ts
import { NObjParseNext, adjustNObjValue, stringifyNObj, pruneEmptyValues } from '@isdk/nobj'

const schema = { type: 'object', properties: { Name: { type: 'string' }, Tags: { type: 'array', items: { type: 'string' } } } }

const value = await NObjParseNext('Name: 张三\nTags:\n  - a\n  - b', schema, { profile: 'full' })
// { Name: '张三', Tags: ['a', 'b'] }

stringifyNObj(value, schema)
adjustNObjValue(value, schema, { emptyValue: 'byType' })
pruneEmptyValues(value, { maxDepth: 3 })
```

| Function | Direction | Notes |
|---|---|---|
| `NObjParseNext(text, schema?, options?)` | text → value | schema-guided recursive descent |
| `adjustNObjValue(value, schema?, options?)` | value → value | the **low level**: `emptyValue` and skip directives become concrete data here; both directions call it |
| `stringifyNObj(value, schema?, options?)` | value → text | thin wrapper over `textify` (`@isdk/ai-tool`); defaults `objectPrefix:''` / `arrayPrefix:'-'` / `indent:2` / `inlineStyle:'never'` / `stringQuoting:'auto'`, all overridable |
| `pruneEmptyValues(value, options?)` | value → value | helper: drop `''` / `[]` / `{}` (optionally `null` / `0` / `false`), with recursion-depth control |

Key `options`: `profile` (`'core-0.1' | 'full'`, default `full`), `emptyValue` (`drop | null | raw | byType`, default `drop`, ignored on core), `skipDirectives` (default `['$source']`), `onDiagnostic` (fires when `additionalProperties: false` drops an undeclared key; never on core).

There is also `fillMissing` (default `false`, but `true` inside `stringifyNObj`: in a non-`drop` mode a declared property the value lacks is written in its empty form). Reading never fills, and an empty container is never filled. The default writer shape is the core one: nested arrays as `- - a1`, and an `x-sep` array as one separator-separated line with separators inside values escaped.

**Round-trip property**: `parse(stringify(parse(text))) === parse(text)` holds for every graded read case in the conformance corpus — **85 cases, `core` and `full` alike, including the 8 loose-mode cases with no declared schema** — with no exception list (`test/nobj-roundtrip.test.ts`). The writer builds on `textify` (`@isdk/ai-tool`), using its `nestedArrayStyle` and `TextifyRawText` (both default-compatible).

Passing `undefined` or `{}` as `schema` is the "infer it from the text" loose mode: the two are the **same shape** (D5), and inference only happens on `full`, all-or-nothing and ordered — object if every line carries a key, else array if every line carries a list marker, else the text stays a string. On `core-0.1` neither shape infers anything. The word lists that `full` guesses with are exported constants (`CORE_TRUE_WORDS`, `FULL_EXTRA_*_WORDS`) so a third-party implementer can see exactly what `core` does not ask them to implement.

Adjudicated semantics: `conformance/OPEN-QUESTIONS.md`.

## Running conformance

```bash
pnpm install
pnpm run conformance   # corpus check → reference impl (vitest) → Python 2nd impl → divergence report
```

| What | Where |
|---|---|
| Normative example files (human + machine) | `examples/nobj/` |
| Corpus (generated — never hand-edit) | `conformance/cases/` |
| Reference implementation runner | `conformance/conformance.test.ts` (vitest; loads the heavy dependency chain that plain tsx cannot) |
| Second, independently written implementation (core only) | `conformance/py/nobj_core.py` |
| Divergence report | `conformance/REPORT.md` |
| Implementation notes (recursive descent, anchor slicing) | `guides/nobj-parse.cn.md` |

## Relation to the paper

The A2 paper (specification + reference implementation + conformance suite + two independent implementations + the round-trip property) is written in `paper/`, and this package *is* its artifact: every number in the paper must come from the commands above.
