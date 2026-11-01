// SPDX-License-Identifier: Apache-2.0
/**
 * @isdk/nobj — schema-guided parsing of natural-language text into objects,
 * and the matching writer. The inverse direction of `@isdk/json-schema-text`
 * (which renders *schemas*; this package reads and writes *values*).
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
