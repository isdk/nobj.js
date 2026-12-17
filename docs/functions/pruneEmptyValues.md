[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / pruneEmptyValues

# Function: pruneEmptyValues()

> **pruneEmptyValues**(`value`, `options?`): `any`

Defined in: [nobj-value.ts:297](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/nobj-value.ts#L297)

Returns a copy of `value` with empty entries removed: `undefined`, `''`,
empty arrays, empty objects (and, on request, `null` / `0` / `false`).

A container that becomes empty after pruning its children is itself pruned,
so `[{ note: '' }]` disappears rather than leaving `[{}]`. The root is the
exception: it collapses to `{}` / `[]` instead of vanishing.

## Parameters

### value

`any`

Any JSON-ish value.

### options?

[`PruneEmptyOptions`](../interfaces/PruneEmptyOptions.md) = `{}`

See [PruneEmptyOptions](../interfaces/PruneEmptyOptions.md).

## Returns

`any`
