[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / fieldLabelPattern

# Function: fieldLabelPattern()

> **fieldLabelPattern**(`separators?`): `string`

Defined in: [field-label.ts:98](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/field-label.ts#L98)

The label grammar: 1-3 words. How the boundary between two words may be **written** is the
`separators` form's question, so the grammar takes the form instead of hard-coding an answer
(ruling D19, closing the case where one tier answered "is this line a field?" twice: the
declared-key matcher folded `Official  language` while this grammar refused it, so an undeclared
doubled space was silently glued onto the value above it).

- form off (the `core-0.1` default): exactly one ASCII space — byte-predictable for a minimal
  implementation, and what the second implementation `nobj-py` implements;
- form on: one or more `KEY_SEPARATORS` characters, so `Official  language`, `Official\tlanguage`
  and `Official–language` are labels here exactly as they are labels to the declared-key matcher
  (`keyPatternsOf`, which joins the same words with the same character class).

Neither way accepts `.`, a non-breaking space or an ideographic space: [KEY\_SEPARATORS](../variables/KEY_SEPARATORS.md) is a
closed list, and widening it is a claim about bytes that has to be measured (0 of the 155,403
recorded model-reply lines contain one), not inherited from `\s`.

## Parameters

### separators?

`boolean` = `false`

## Returns

`string`
