// SPDX-License-Identifier: Apache-2.0
/**
 * Grammar-constrained writing: the baseline a reviewer will ask for.
 *
 * Everything else in bench/model-write prices the READER against bytes the model produced freely.
 * The obvious objection is that grammar-constrained decoding removes those failure modes before a
 * reader ever sees them. It does — so measure what is left after the grammar has done its job:
 * the values. A grammar can supply structure and even the keys; it cannot make the model copy
 * `0644` without turning it into `420`, or keep a long value on one line, or stop truncating.
 *
 * Two constraint kinds, both per request:
 *  - `line`: GBNF for the label-per-line protocol, one entry per declared field, fixed order;
 *  - `json`: JSON Schema (the server compiles it to a grammar itself, which is what a production
 *    integration actually does);
 *  - `json-object`: "JSON mode" without a schema - structurally valid, semantically untyped. This is
 *    what most integrations actually ship, and it is where the typing hazard survives.
 *  `json` and `json-object` both ignore `keying`: without a schema there are no schema keys.
 *
 * Three keyings, and this is the part with a hypothesis attached. Under a grammar the schema keys are
 * emitted by the decoder, so they enter the context as tokens rather than as something the model
 * chose. If key wording still moves the VALUE accuracy when values are scored by position, that is an
 * instruction-channel effect that survives grammar projection - not a formatting effect.
 */
export type ConstraintKind = 'none' | 'line' | 'json' | 'json-object'
export type Keying = 'display' | 'abbrev' | 'opaque'

export const CONSTRAINT_KINDS: ConstraintKind[] = ['none', 'line', 'json', 'json-object']
export const KEYINGS: Keying[] = ['display', 'abbrev', 'opaque']

/** Deterministic and invertible: the scorer must be able to say which field an emitted key is. */
export function keyName(key: string, index: number, keying: Keying): string {
  if (keying === 'display') return key
  if (keying === 'opaque') return `attr_${String(index + 1).padStart(2, '0')}`
  const stem = key.replace(/[^a-z]/gi, '').toLowerCase()
  const short = stem.slice(0, 3) || 'f'
  // abbreviations collide (three `co...` fields in the same record); a collision would silently
  // mis-bind, so the suffix is part of the treatment rather than an apology for it
  return short + String(index + 1)
}

const lit = (s: string) => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`

/**
 * Fixed order, one entry per field, newline separated, value = the rest of the line. Fixed order is
 * not a convenience: it is what makes a value attributable to a field even when the keys themselves
 * are the treatment, and it is what llama.cpp's own schema-to-grammar produces for JSON.
 */
export function lineGrammar(keys: string[], keying: Keying): string {
  const entries = keys.map((k, i) => `${lit(keyName(k, i, keying))} ":" " "? value`)
  return ['root ::= ' + entries.join(' "\\n" '), 'value ::= [^\\n]*', ''].join('\n')
}

/** Same field set as a JSON Schema: strings all the way down, so a scalar hazard stays a string. */
export function jsonSchema(keys: string[], keying: Keying): Record<string, unknown> {
  const names = keys.map((k, i) => keyName(k, i, keying))
  return {
    type: 'object',
    properties: Object.fromEntries(names.map((n) => [n, { type: 'string' }])),
    required: names,
    additionalProperties: false,
  }
}

/** What to put in the request body for a constraint kind. */
export function constraintBody(
  kind: ConstraintKind,
  keys: string[],
  keying: Keying
): { grammar?: string; response_format?: unknown } {
  if (kind === 'line') return { grammar: lineGrammar(keys, keying) }
  if (kind === 'json')
    return { response_format: { type: 'json_schema', json_schema: { schema: jsonSchema(keys, keying) } } }
  // the production default: "JSON mode" with no schema. Structure is enforced, TYPES are not, so the
  // scalar hazards stay free to be coerced by the model rather than by a reader.
  if (kind === 'json-object') return { response_format: { type: 'json_object' } }
  return {}
}
