// SPDX-License-Identifier: Apache-2.0
/**
 * Deliberately loose JSON Schema shape.
 *
 * NObj reads a practical subset: `type` (incl. unions), `properties`,
 * `patternProperties`, `additionalProperties`, `items`, `oneOf`/`anyOf`,
 * `name`, `x-sep`, and contract directives such as `$source`.
 * `$ref` / `allOf` / `$defs` are **not** resolved by this package — see
 * `criteria/OPEN-QUESTIONS.md in @isdk/nobj-paper` (known limitation).
 */
export interface JSONSchemaLike {
  type?: string | string[]
  properties?: Record<string, JSONSchemaLike>
  patternProperties?: Record<string, JSONSchemaLike>
  additionalProperties?: boolean | JSONSchemaLike
  items?: JSONSchemaLike | JSONSchemaLike[]
  oneOf?: JSONSchemaLike[]
  anyOf?: JSONSchemaLike[]
  /** Display name used in text instead of the property key. */
  name?: string
  /** Custom separator for array values (string or RegExp). */
  'x-sep'?: string | RegExp
  required?: string[]
  [extension: string]: any
}
