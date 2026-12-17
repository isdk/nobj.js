[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / NObjDroppedKeyDiagnostic

# Interface: NObjDroppedKeyDiagnostic

Defined in: [options.ts:36](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L36)

An undeclared key dropped because the Schema's `additionalProperties` forbids it (the `full` profile
only). Reported under this name on either channel: the line parser drops the line, and the pseudo-JSON
rung drops the member. Which channel read the bytes does not decide whether a consumer can see it.

## Properties

### code

> **code**: `"dropped_key"`

Defined in: [options.ts:37](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L37)

***

### key

> **key**: `string`

Defined in: [options.ts:38](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L38)

***

### line

> **line**: `number`

Defined in: [options.ts:40](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L40)

1-based line number in the parsed text.
