[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / adjustNObjValue

# Function: adjustNObjValue()

> **adjustNObjValue**(`value`, `schema?`, `options?`): `any`

Defined in: [nobj-value.ts:35](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/nobj-value.ts#L35)

Returns a copy of `value` adjusted to the shared NObj options.

## Parameters

### value

`any`

Any JSON-ish value (the parser's result, or the object to render).

### schema?

[`JSONSchemaLike`](../interfaces/JSONSchemaLike.md)

Schema describing `value`; used for type-directed empty values,
                null permission, and skip-directive lookup. Missing schema means
                "no information": null stays allowed, containers stay untouched.

### options?

[`NObjOptions`](../interfaces/NObjOptions.md) = `{}`

The shared NObj options (`emptyValue`, `skipDirectives`, `profile`).

## Returns

`any`
