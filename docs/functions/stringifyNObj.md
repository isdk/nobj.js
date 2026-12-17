[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / stringifyNObj

# Function: stringifyNObj()

> **stringifyNObj**(`value`, `schema?`, `options?`): `string`

Defined in: [nobj-stringify.ts:51](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/nobj-stringify.ts#L51)

Renders a value as NObj text.

## Parameters

### value

`any`

The value to render.

### schema?

[`JSONSchemaLike`](../interfaces/JSONSchemaLike.md)

Schema describing `value`; drives the shared adjustment
                (empty values, skip directives) and display-name mapping.

### options?

[`NObjRenderOptions`](../interfaces/NObjRenderOptions.md) = `{}`

Shared options plus writer style knobs. `fillMissing` defaults to
                true here: with an empty-value mode other than `drop`, a declared
                property the value lacks is written in its empty form.

## Returns

`string`
