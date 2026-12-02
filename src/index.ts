// SPDX-License-Identifier: Apache-2.0
/**
 * @isdk/nobj — read, adjust and write JSON *values* written as text (NObj).
 * A JSON Schema is a *parameter* here: it guides keys, types, nesting and how much
 * sloppiness to tolerate. It is not the content — this package neither textualizes
 * schemas nor enforces a contract (no `required` / type errors).
 *
 * Three layers, one option surface (`NObjOptions`):
 *   - `NObjParseNext`    text  -> value
 *   - `adjustNObjValue`  value -> value   (the shared low-level adjustment)
 *   - `stringifyNObj`    value -> text    (thin wrapper over `textify` in `@isdk/ai-tool`)
 *
 * Conformance profiles: the criteria, the corpus and the rulings live in
 * `@isdk/nobj-conformance` (inside `@isdk/nobj-paper`); `core-0.1` is the guaranteed
 * floor, `full` is what this package implements.
 */
export * from './options'
export * from './nobj-parse'
export * from './nobj-stringify'
export * from './nobj-value'
// The grammar and matching helpers (`fieldLabelOfLine`, `lineLooksLikeField`, `normalizeKeyName`,
// `keyPatternsOf`, `removeMarkdown`, `jsonRepairOptionsOf`, …) are re-exported by `nobj-parse` on
// purpose: ruling D11 says what counts as a key is the same on every profile — only output tolerance
// is a `full` feature — so a third party implementing `core-0.1` needs them public, and the
// instruments in `@isdk/nobj-paper` measure them through this entry point.
export type * from './types'
