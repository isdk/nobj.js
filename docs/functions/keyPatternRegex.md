[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / keyPatternRegex

# Function: keyPatternRegex()

> **keyPatternRegex**(`pattern`, `forRemoval?`, `forms?`): `RegExp`

Defined in: [key-matching.ts:256](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/key-matching.ts#L256)

Builds a matcher from an ALREADY-ESCAPED pattern source (from keyPatternsOf).
Passing a pattern into getObjectKeyRegex's `key` argument would escape the pattern itself
(its separator token would become literal brackets) - this is the only sanctioned entry point.

## Parameters

### pattern

`string`

### forRemoval?

`boolean` = `false`

### forms?

[`ResolvedKeyNames`](../type-aliases/ResolvedKeyNames.md) = `ALL_FORMS`

## Returns

`RegExp`
