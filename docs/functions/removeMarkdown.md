[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / removeMarkdown

# Function: removeMarkdown()

> **removeMarkdown**(`text`, `options?`): `string`

Defined in: [markdown.ts:35](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/markdown.ts#L35)

Cleans markdown noise around a value. Protects `@`-command lines, drops blank edges, keeps the
indentation of content lines, and (per `MarkdownOptions`) may drop ``` fence markers.

## Parameters

### text

`string`

### options?

[`MarkdownOptions`](../interfaces/MarkdownOptions.md) = `{}`

## Returns

`string`
