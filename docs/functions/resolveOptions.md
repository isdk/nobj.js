[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / resolveOptions

# Function: resolveOptions()

> **resolveOptions**(`options?`): [`ResolvedNObjOptions`](../interfaces/ResolvedNObjOptions.md)

Defined in: [options.ts:391](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L391)

Resolves profile defaults. `core-0.1` deliberately ignores `emptyValue` and
`onDiagnostic`: the core profile carries no ISDK contract semantics, so a
third-party core implementation never has to reproduce them.

## Parameters

### options?

[`NObjOptions`](../interfaces/NObjOptions.md) = `{}`

## Returns

[`ResolvedNObjOptions`](../interfaces/ResolvedNObjOptions.md)
