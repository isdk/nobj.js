[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / normalizeKeyName

# Function: normalizeKeyName()

> **normalizeKeyName**(`name`): `string`

Defined in: [key-matching.ts:81](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/key-matching.ts#L81)

Normalizes a field-name label under every form: the tolerant reading, kept as a named helper
because callers outside this package measure key spelling with it (benchmarks, compliance).

Owner ruling (2026-11-08): the parser must not presuppose how a model writes a field name.
`official_language`, `officialLanguage`, `Official language` and `OFFICIAL-LANGUAGE` are one
field. So: strip emphasis/quote markers, split camelCase, fold the separator runs into single
spaces, then case-fold.

## Parameters

### name

`string`

## Returns

`string`
