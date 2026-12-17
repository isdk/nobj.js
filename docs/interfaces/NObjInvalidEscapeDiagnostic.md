[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / NObjInvalidEscapeDiagnostic

# Interface: NObjInvalidEscapeDiagnostic

Defined in: [options.ts:129](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L129)

A backslash a quoted value carries that strict JSON defines no escape for (`\d`, `\C`, `\x41`, a
trailing lone `\`). The bytes are kept — a backslash is content, and only the escapes JSON defines
decode (ruling D15) — and the declining is recorded, so a caller can see the one place the reader
looked at something and chose not to act. `@isdk/json-repair` flags the same event on the
pseudo-JSON rung (`invalid-escape`); NObj reports both under this name, because which channel read
the bytes may not decide whether the caller can see it (I-25's rule).

Only quoted values are in scope: outside quotes there is no escape syntax to fail, so `V: C:\Users`
is text and stays unremarked.

## Properties

### code

> **code**: `"invalid_escape"`

Defined in: [options.ts:130](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L130)

***

### escapes

> **escapes**: `string`[]

Defined in: [options.ts:134](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L134)

The sequences as written (`['\U']`), duplicates folded; `['\']` is a trailing lone backslash.

***

### line

> **line**: `number`

Defined in: [options.ts:132](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L132)

1-based line the quoted value sits on.
