[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / PruneEmptyOptions

# Interface: PruneEmptyOptions

Defined in: [nobj-value.ts:265](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/nobj-value.ts#L265)

Options for [pruneEmptyValues](../functions/pruneEmptyValues.md).

This is deliberately separate from `emptyValue` (which only decides how an
*absent* value is written). Pruning is a data-level cleanup: useful before
handing a value to another LLM, where empty fields invite fabrication.

## Properties

### includeFalse?

> `optional` **includeFalse?**: `boolean`

Defined in: [nobj-value.ts:277](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/nobj-value.ts#L277)

Treat `false` as empty. Default `false`.

***

### includeNull?

> `optional` **includeNull?**: `boolean`

Defined in: [nobj-value.ts:273](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/nobj-value.ts#L273)

Treat `null` as empty. Default `false` — `null` means "explicitly empty".

***

### includeZero?

> `optional` **includeZero?**: `boolean`

Defined in: [nobj-value.ts:275](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/nobj-value.ts#L275)

Treat `0` / `NaN` as empty. Default `false`.

***

### keep?

> `optional` **keep?**: `string`[]

Defined in: [nobj-value.ts:281](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/nobj-value.ts#L281)

Keys that are never pruned, whatever their value.

***

### maxDepth?

> `optional` **maxDepth?**: `number`

Defined in: [nobj-value.ts:271](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/nobj-value.ts#L271)

Which container levels get scanned: the root container is level 1, its
children level 2, and so on. `1` prunes only the root's direct values;
`0` prunes nothing. Default: unlimited.

***

### whitespaceIsBlank?

> `optional` **whitespaceIsBlank?**: `boolean`

Defined in: [nobj-value.ts:279](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/nobj-value.ts#L279)

Treat whitespace-only strings as empty. Default `true`.
