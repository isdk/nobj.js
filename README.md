# @isdk/nobj

**Parse natural-language / loosely structured text into schema-guided objects.** The inverse direction of `@isdk/json-schema-text` (structure → text).

License: **Apache-2.0** (`LICENSE`); every source file carries `SPDX-License-Identifier: Apache-2.0`.

> **Status: skeleton (step S1).** The implementation has not been moved in yet — `src/index.ts` is a placeholder.
> Migration plan: `packages/ai-tool-agent/nobj-extract-plan.cn.md`. **Not published to npm yet** (publishing is a public disclosure and must follow the first patent filing).

## Conformance profiles

- **`core-0.1`** — the minimal interoperable subset: `Key: value` lines, indentation-nested objects, `- ` arrays, `- -` nested arrays, scalar coercion (`string/integer/number/boolean/null`), quote stripping, indentation-based multi-line strings, CJK keys and values.
- **`full`** — `core-0.1` + markdown noise, pseudo-JSON noise, inline comma arrays, implicit object arrays, `additionalProperties`/`patternProperties`, strict inference, `oneOf/anyOf`, `x-sep`, and **`skipDirectives` (`$source` and friends)**. Contract fields live in `full`: **`core` carries no ISDK contract semantics**, which is what lets third parties implement it independently.

Implementations must declare their profile; cases outside it are reported as `skipped`, never as failures.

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

## Relation to the paper

The A2 paper (specification + reference implementation + conformance suite + two independent implementations + the round-trip property) is written in `paper/`, and this package *is* its artifact: every number in the paper must come from the commands above.
