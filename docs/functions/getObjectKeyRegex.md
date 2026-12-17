[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / getObjectKeyRegex

# Function: getObjectKeyRegex()

> **getObjectKeyRegex**(`key`, `forRemoval?`, `pattern?`, `forms?`): `RegExp`

Defined in: [key-matching.ts:154](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/key-matching.ts#L154)

Generates a regex to match a property key in the text.
Handles various prefixes (markdown headers, list markers) and colon variations.

## Parameters

### key

`string`

The property key to match.

### forRemoval?

`boolean` = `false`

If true, the regex will include trailing spaces for easier replacement.

### pattern?

`string`

An already-escaped regex source (from keyPatternsOf).

### forms?

[`ResolvedKeyNames`](../type-aliases/ResolvedKeyNames.md) = `ALL_FORMS`

The `keyNames` forms in force; `case` is the only one that changes the matcher,
               because it decides whether the comparison ignores letter case.

## Returns

`RegExp`
