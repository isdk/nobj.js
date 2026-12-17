[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / NObjDroppedTextDiagnostic

# Interface: NObjDroppedTextDiagnostic

Defined in: [options.ts:49](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L49)

Text the pseudo-JSON rung dropped to get at the document: the prose, fence or `---` wrapper a
model put around it. `@isdk/json-repair` reports it as `RepairResult.discarded`; NObj forwards it
verbatim. Locating is a tolerance, and a tolerance that is invisible is not an implementation
(the same demand ruling D13 makes of `fences` and `pseudoJson`).

## Properties

### code

> **code**: `"json_text_dropped"`

Defined in: [options.ts:50](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L50)

***

### text

> **text**: `string`

Defined in: [options.ts:51](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L51)
