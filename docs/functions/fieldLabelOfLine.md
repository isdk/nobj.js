[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / fieldLabelOfLine

# Function: fieldLabelOfLine()

> **fieldLabelOfLine**(`lineContent`, `maxKeyLength?`, `separators?`): `string` \| `null`

Defined in: [field-label.ts:130](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/field-label.ts#L130)

The key of a key-shaped line, or null when the line is not key-shaped.

## Parameters

### lineContent

`string`

### maxKeyLength?

`number` = `MAX_FIELD_LABEL_LENGTH`

### separators?

`boolean` = `false`

whether the written word boundary is free (the `separators` form); see
                    [fieldLabelPattern](fieldLabelPattern.md). `false` is the core grammar.

## Returns

`string` \| `null`
