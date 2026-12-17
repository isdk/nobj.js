[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / splitBySeparator

# Function: splitBySeparator()

> **splitBySeparator**(`text`, `separator`): `string`[]

Defined in: [nobj-parse.ts:1377](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/nobj-parse.ts#L1377)

Splits a string by a separator, while respecting quotes and nested brackets.
It also respects backslash escaping of the separator.

## Parameters

### text

`string`

The string to split.

### separator

`string` \| `RegExp`

The separator (string or RegExp).

## Returns

`string`[]

An array of split parts.
