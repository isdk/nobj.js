[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / NObjNoiseSkippedDiagnostic

# Interface: NObjNoiseSkippedDiagnostic

Defined in: [options.ts:59](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L59)

A line the reader skipped as document furniture: a rule (`---`, `***`, `___`), a document end
(`...`), or a rule naming a format the schema can read (`--- yaml`). Skipping is a tolerance, so
it is stated — the same demand ruling D13 makes of `fences` and `pseudoJson`.

## Properties

### code

> **code**: `"noise_skipped"`

Defined in: [options.ts:60](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L60)

***

### line

> **line**: `number`

Defined in: [options.ts:64](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L64)

1-based line number in the parsed text.

***

### text

> **text**: `string`

Defined in: [options.ts:62](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L62)

The line as it appeared in the text.
