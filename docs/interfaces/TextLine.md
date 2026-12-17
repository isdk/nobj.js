[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / TextLine

# Interface: TextLine

Defined in: [nobj-parse.ts:63](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/nobj-parse.ts#L63)

Represents a single line of text with its metadata.

## Properties

### content

> **content**: `string`

Defined in: [nobj-parse.ts:65](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/nobj-parse.ts#L65)

Content after trimming whitespace.

***

### indent

> **indent**: `number`

Defined in: [nobj-parse.ts:69](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/nobj-parse.ts#L69)

Indentation level (number of leading spaces).

***

### index

> **index**: `number`

Defined in: [nobj-parse.ts:71](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/nobj-parse.ts#L71)

Original line number in the source text.

***

### isKeyRemainder?

> `optional` **isKeyRemainder?**: `boolean`

Defined in: [nobj-parse.ts:85](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/nobj-parse.ts#L85)

True for the text left over on the same line after a key was removed (`Note: see below: x`
leaves `see below: x`). Such text is the value of that key: it must not be scanned for another
key, or a colon inside a sentence would invent a nested object.

***

### isListItem

> **isListItem**: `boolean`

Defined in: [nobj-parse.ts:73](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/nobj-parse.ts#L73)

Whether the line starts with a list marker (e.g., '-', '*', '1.').

***

### kind

> **kind**: [`LineKind`](../type-aliases/LineKind.md)

Defined in: [nobj-parse.ts:79](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/nobj-parse.ts#L79)

What this line is, decided once in `preprocess` and read everywhere else (see `line-kind.ts`).
Schema-independent on purpose: the kind answers "what shape is this line", never "may this
profile drop it".

***

### rawContent

> **rawContent**: `string`

Defined in: [nobj-parse.ts:67](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/nobj-parse.ts#L67)

Original line content including whitespace.
