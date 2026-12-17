[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / NObjNullFromTextDiagnostic

# Interface: NObjNullFromTextDiagnostic

Defined in: [options.ts:202](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L202)

Text a declared `type: 'null'` replaced with `null`. The type asks for nothing, and the model wrote
something: the bytes disappear from the result, which is the same cost ruling D21 makes a number
conversion declare. An empty value is not this — an empty value is the `emptyValue` rule.

## Properties

### code

> **code**: `"null_from_text"`

Defined in: [options.ts:203](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L203)

***

### line

> **line**: `number`

Defined in: [options.ts:205](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L205)

1-based line where the value starts.

***

### text

> **text**: `string`

Defined in: [options.ts:207](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L207)

The value as written, which nothing in the result now carries.

***

### value

> **value**: `null`

Defined in: [options.ts:209](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L209)

What the reader returned.
