[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / foldKeyLabel

# Function: foldKeyLabel()

> **foldKeyLabel**(`name`, `forms?`): `string`

Defined in: [key-matching.ts:63](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/key-matching.ts#L63)

The comparison form of a name: what two labels have to reduce to in order to be one field, under
the forms in force. `case` folds letters and, with it, the camelCase boundary; `separators`
folds the written boundary between words. With both off the name reduces to itself, which is
what "matched byte for byte" means.

camelCase is split only when both forms are on: a boundary written as a letter-case change is
invisible to a case-sensitive comparison, and `separators` alone must not turn `homeTown` into
`home_town`'s twin (same rule as `@isdk/json-repair`, so both channels agree).

## Parameters

### name

`string`

### forms?

[`ResolvedKeyNames`](../type-aliases/ResolvedKeyNames.md) = `ALL_FORMS`

## Returns

`string`
