[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / keyNameFormsOf

# Function: keyNameFormsOf()

> **keyNameFormsOf**(`options?`): [`ResolvedKeyNames`](../type-aliases/ResolvedKeyNames.md)

Defined in: [options.ts:424](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L424)

Which name forms apply: the set the caller names, otherwise the profile's default —
`['displayName']` on `core-0.1`, every form on `full` (ruling I-32: the tiers are statements
about these forms, nothing else).

A name outside [KEY\_NAME\_FORMS](../variables/KEY_NAME_FORMS.md) is an error rather than a silently empty set: a typo in a
permission reads as a strictness choice, and strictness looks like success.

## Parameters

### options?

[`NObjOptions`](../interfaces/NObjOptions.md) = `{}`

## Returns

[`ResolvedKeyNames`](../type-aliases/ResolvedKeyNames.md)
