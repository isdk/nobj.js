[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / UNTYPED\_NUMBER\_PATTERN

# Variable: UNTYPED\_NUMBER\_PATTERN

> `const` **UNTYPED\_NUMBER\_PATTERN**: `RegExp`

Defined in: [nobj-parse.ts:133](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/nobj-parse.ts#L133)

The number shape D22 admits: an optionally signed decimal with an optional fraction and exponent.
A leading zero is a written digit run, so `0644` is 644 — as the pseudo-JSON channel already reads
it — not an octal claim. What JavaScript's `Number()` took and no JSON writer emits stays text:
`0x10`, `Infinity`, `NaN`, `1_000`, and a number with a tail (`42 apples`).
