[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / getGenericKeyRegex

# Function: getGenericKeyRegex()

> **getGenericKeyRegex**(`forRemoval?`, `separators?`): `RegExp`

Defined in: [field-label.ts:161](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/field-label.ts#L161)

Regex matching ANY key-shaped line, used to discover undeclared keys
(`additionalProperties`, boundary detection). See DISCOVERED\_KEY\_COLON\_PATTERN for why this colon
rule is stricter than the one used for declared keys.

## Parameters

### forRemoval?

`boolean` = `false`

if true, includes trailing spaces so the match can be removed.

### separators?

`boolean` = `false`

the `separators` form in force (see [fieldLabelPattern](fieldLabelPattern.md)). Discovery and
                    line identity must use the same grammar, or the two answer "is this a field?"
                    differently for one tier (ruling D19).

## Returns

`RegExp`
