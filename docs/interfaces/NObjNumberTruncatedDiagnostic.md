[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / NObjNumberTruncatedDiagnostic

# Interface: NObjNumberTruncatedDiagnostic

Defined in: [options.ts:104](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L104)

A declared `integer`/`number` whose value leads with a number and then says something else
(`42 apples` → `42`). Reading the leading number IS the conversion (ruling D21) — what the conversion
costs is the rest of the text, and a cost that deletes content is stated rather than kept quiet
(ruling D13). The most common way to meet this is a field the indent rule left inside a value
(ruling D20): the value is `1\nB: 2`, the number is `1`, and `B: 2` is what disappeared.

A value that does not lead with a number is a conversion miss and stays text (ruling D6), which is
reported by nothing: the reader kept every byte it was given.

## Properties

### code

> **code**: `"number_truncated"`

Defined in: [options.ts:105](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L105)

***

### dropped

> **dropped**: `string`

Defined in: [options.ts:115](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L115)

The text the conversion did not use.

***

### line

> **line**: `number`

Defined in: [options.ts:109](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L109)

1-based line where the value starts.

***

### text

> **text**: `string`

Defined in: [options.ts:111](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L111)

The value as written.

***

### type

> **type**: `"number"` \| `"integer"`

Defined in: [options.ts:107](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L107)

The declared type that asked for a number.

***

### value

> **value**: `number`

Defined in: [options.ts:113](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L113)

What the reader returned.
