[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / MarkdownEmphasisMode

# Type Alias: MarkdownEmphasisMode

> **MarkdownEmphasisMode** = `"keep"` \| `"unwrap-lines"`

Defined in: [options.ts:349](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L349)

What to do with `**bold**` / `_italic_` markers in the text being parsed.
- `'keep'`: text is taken verbatim (what `core-0.1` does - a minimal implementation does no
  markdown hygiene at all).
- `'unwrap-lines'`: a line whose whole content is wrapped in emphasis, or that opens with an
  emphasized label, has that wrapper removed. Emphasis in the middle of a line is never touched.
Default: `'unwrap-lines'` on `full` (the production profile cleans markdown noise, values included),
`'keep'` on `core-0.1`.
