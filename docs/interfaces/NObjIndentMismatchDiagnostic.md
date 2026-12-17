[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / NObjIndentMismatchDiagnostic

# Interface: NObjIndentMismatchDiagnostic

Defined in: [options.ts:76](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L76)

A line whose label the Schema declares, sitting at an indent that is not its level's (I-38).
Reported whether or not anything was corrected: by default such a line is continuation text of the
value above it (ruling D17), and a scalar value drops it — a lost field nobody was told about is
what this report exists to make visible.

`what: 'item'` is the same hazard on a list item. The reader never rebuilds a list from it: under
a list there is no declared name to vouch for the line, so re-adopting it would be guessing.

## Properties

### code

> **code**: `"indent_mismatch"`

Defined in: [options.ts:77](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L77)

***

### expectedIndent

> **expectedIndent**: `number`

Defined in: [options.ts:87](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L87)

The indent of the level the line was read at.

***

### fixed

> **fixed**: `boolean`

Defined in: [options.ts:89](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L89)

Whether the line was re-adopted as a field (`correctKeyIndent`).

***

### indent

> **indent**: `number`

Defined in: [options.ts:85](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L85)

Leading whitespace counted in characters, where a tab is one — the rule the reader follows.

***

### key

> **key**: `string` \| `null`

Defined in: [options.ts:81](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L81)

The declared key the line names; `null` for a list item.

***

### line

> **line**: `number`

Defined in: [options.ts:83](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L83)

1-based line number in the parsed text.

***

### what

> **what**: `"key"` \| `"item"`

Defined in: [options.ts:79](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L79)

What the line is: a field label, or a list item.

***

### why

> **why**: `"fixed"` \| `"duplicate"` \| `"switch_off"` \| `"array_item"`

Defined in: [options.ts:91](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L91)

Why it went the way it went, so a caller can tell a refusal from a disabled switch.
