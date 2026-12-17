[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / MarkdownOptions

# Interface: MarkdownOptions

Defined in: [markdown.ts:19](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/markdown.ts#L19)

Options of [removeMarkdown](../functions/removeMarkdown.md). Same vocabulary as `NObjOptions`.

## Properties

### emphasis?

> `optional` **emphasis?**: [`MarkdownEmphasisMode`](../type-aliases/MarkdownEmphasisMode.md)

Defined in: [markdown.ts:23](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/markdown.ts#L23)

What to do with `**bold**` / `_italic_` markers. Default `'unwrap-lines'`.

***

### fences?

> `optional` **fences?**: [`MarkdownFenceMode`](../type-aliases/MarkdownFenceMode.md)

Defined in: [markdown.ts:21](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/markdown.ts#L21)

Whether ``` fence markers may be removed. Default `'extract'`.
