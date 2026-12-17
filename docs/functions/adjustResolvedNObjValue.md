[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / adjustResolvedNObjValue

# Function: adjustResolvedNObjValue()

> **adjustResolvedNObjValue**(`value`, `schema`, `options`): `any`

Defined in: [nobj-value.ts:43](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/nobj-value.ts#L43)

Same as [adjustNObjValue](adjustNObjValue.md), for callers that resolved their options once at their own entry
point (the parser does this) rather than re-deriving defaults at every layer.

## Parameters

### value

`any`

### schema

[`JSONSchemaLike`](../interfaces/JSONSchemaLike.md) \| `undefined`

### options

[`ResolvedNObjOptions`](../interfaces/ResolvedNObjOptions.md)

## Returns

`any`
