[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / keyPatternsOf

# Function: keyPatternsOf()

> **keyPatternsOf**(`key`, `displayName?`, `forms?`): `string`[]

Defined in: [key-matching.ts:91](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/key-matching.ts#L91)

Every regex source that must read as the same field: one from the canonical key, one from the
declared display name (`name`) when the `displayName` form is on. The canonical key and the
display name are aliases, not an either/or choice - this reverses the earlier "strict
replacement" behaviour.

## Parameters

### key

`string`

### displayName?

`string`

### forms?

[`ResolvedKeyNames`](../type-aliases/ResolvedKeyNames.md) = `ALL_FORMS`

## Returns

`string`[]
