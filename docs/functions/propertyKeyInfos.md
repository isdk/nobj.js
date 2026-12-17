[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / propertyKeyInfos

# Function: propertyKeyInfos()

> **propertyKeyInfos**(`schema`, `options?`, `__namedParameters?`): `object`[]

Defined in: [key-matching.ts:233](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/key-matching.ts#L233)

One entry per declared property: canonical key, display name, accepted patterns.

`skipSkipped` defaults to false on purpose: a *skipped* property must still be recognized as a
key (so its line is consumed as a field boundary instead of being absorbed into the previous
value), and Phase 1 then drops it. Filtering it out here made `$source` lines continuation text.

## Parameters

### schema

`any`

### options?

[`NObjOptions`](../interfaces/NObjOptions.md) = `{}`

### \_\_namedParameters?

#### skipSkipped?

`boolean` = `false`

## Returns

`object`[]
