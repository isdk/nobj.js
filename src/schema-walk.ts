// SPDX-License-Identifier: Apache-2.0
/** Schema navigation shared by the adjustment layer and the writer. */
import type { JSONSchemaLike } from './types'

/** The property schema for `key` under an object schema (`properties` → `patternProperties` → `additionalProperties`). */
export function childSchemaOf(schema: JSONSchemaLike | undefined, key: string): JSONSchemaLike | undefined {
  if (!schema || typeof schema !== 'object')
    return undefined
  const properties = schema.properties
  if (properties && key in properties)
    return properties[key]
  const patternProperties = schema.patternProperties
  if (patternProperties) {
    for (const pattern of Object.keys(patternProperties)) {
      if (new RegExp(pattern).test(key))
        return patternProperties[pattern]
    }
  }
  const additional = schema.additionalProperties
  return (additional && typeof additional === 'object') ? additional : undefined
}

/** The declared `properties` map of an object schema, if any. */
export function propertiesOf(schema: JSONSchemaLike | undefined): Record<string, JSONSchemaLike> | undefined {
  if (!schema || typeof schema !== 'object' || !schema.properties || typeof schema.properties !== 'object')
    return undefined
  return schema.properties as Record<string, JSONSchemaLike>
}

/** The items schema of an array schema (tuple form falls back to the first entry). */
export function itemSchemaOf(schema: JSONSchemaLike | undefined): JSONSchemaLike | undefined {
  if (!schema || typeof schema !== 'object')
    return undefined
  const items = schema.items
  if (Array.isArray(items))
    return items[0]
  return items
}

/** The declared types, flattening `type: [...]` and `oneOf`/`anyOf` members. */
export function declaredTypes(schema: any): string[] {
  if (!schema || typeof schema !== 'object')
    return []
  if (Array.isArray(schema.type))
    return schema.type.filter((t: any) => typeof t === 'string')
  if (typeof schema.type === 'string')
    return [schema.type]
  const branches = schema.oneOf || schema.anyOf
  if (Array.isArray(branches))
    return branches.flatMap(b => declaredTypes(b))
  return []
}

/** Whether a null value is representable for this schema (unknown schema: yes). */
export function schemaAllowsNull(schema: any): boolean {
  const types = declaredTypes(schema)
  if (!types.length)
    return true
  return types.includes('null')
}
