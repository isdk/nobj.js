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
 * Conformance profiles: see `conformance/README.md` (`core-0.1` is the
 * guaranteed floor, `full` is what this package implements).
 */
export * from './options'
export * from './nobj-parse'
export * from './nobj-stringify'
export * from './nobj-value'
export type * from './types'
