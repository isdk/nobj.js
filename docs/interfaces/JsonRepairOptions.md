[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / JsonRepairOptions

# Interface: JsonRepairOptions

Defined in: [options.ts:465](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L465)

The option object for `@isdk/json-repair`, translated from NObj's own switches.

Ruling D14: the pseudo-JSON path must not receive NObj's resolved options straight through. The
names do not overlap, which would silently mean "all json-repair defaults", and the pseudo-JSON
path would then contradict the switches the line parser honours (alias keys, value boundaries).
Every switch the parse depends on is mapped or stated here; nothing is inherited.

## Properties

### additionalProperties

> **additionalProperties**: `boolean` \| `object`

Defined in: [options.ts:515](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L515)

The JSON Schema keyword `additionalProperties`, as the default for every level that does not
state it. `true` is JSON Schema's own assumption and what the line channel does with a key it
does not declare; a level that writes its own keyword outranks this default either way.

***

### coerceTypes

> **coerceTypes**: `boolean`

Defined in: [options.ts:509](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L509)

Coercing a value to the type the Schema declares (`"Approx. 1,200.50 USD"` -> `1200.5`).
Stated because the line channel converts too: if this ever turned off, the same bytes would give
a number through the pseudo-JSON channel and text through the line channel.

***

### comments

> **comments**: `boolean`

Defined in: [options.ts:503](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L503)

Skipping comment syntax between members. In a label-per-line contract `#` is content.

***

### dangling

> **dangling**: `boolean`

Defined in: [options.ts:490](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L490)

A key or separator the output was cut off at is dropped, and reported by the library.

***

### emptyValue

> **emptyValue**: [`JsonRepairEmptyValueMode`](../type-aliases/JsonRepairEmptyValueMode.md)

Defined in: [options.ts:525](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L525)

How a member the model named and then gave no value to comes out — the library's word for the
question NObj calls `emptyValue`. Its domain is three, not ours: `'keep'` leaves the empty text
the parse produced, `'drop'` leaves the member out, `'null'` writes JSON's null. It never
touches an empty string the model actually wrote: that is content on either channel (ruling D26).
`byType` has no counterpart here: it asks what shape the *declared type* implies, and this switch
is one setting for the whole document. The library names the members it settled
([REPAIR\_EMPTY\_VALUE](../variables/REPAIR_EMPTY_VALUE.md)); the shapes are NObj's to fill (ruling D27).

***

### escapes

> **escapes**: `"raw"` \| `"json5"` \| `"json"`

Defined in: [options.ts:499](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L499)

How much a backslash is trusted as an escape: `'json'` here, and the same rule in the line
channel (ISSUES I-41). What strict JSON defines decodes - that is how a model puts a newline
or a quote inside a string; anything else (`\d`, `\C`, `\$`, `\alpha`, a Windows path) is the
model's content and keeps its backslash. `'json5'` deleted that backslash, and `'raw'` would
un-decode `"a\nb"` and leave `\"` in the value, so the same bytes would mean one thing as
valid JSON (the library parses those with `JSON.parse`) and another as one comma off.

***

### keyMatching

> **keyMatching**: [`JsonKeyMatchSpec`](JsonKeyMatchSpec.md)

Defined in: [options.ts:467](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L467)

The key-name contract, spelled out: which forms may differ, and which names are declared.

***

### literals

> **literals**: `boolean`

Defined in: [options.ts:486](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L486)

Reading another language's bare tokens (`None`, `undefined`) as a literal. Off here: the
 pseudo-JSON channel takes such a token as the text the model wrote. Ruling D22 made that the
 rule for both channels — a property the contract declares without a type is text unless its own
 bytes are JSON's `null` / `true` / `false` or a decimal number (`UNTYPED_BASE_LITERALS`,
 `UNTYPED_NUMBER_PATTERN` in `nobj-parse.ts`). Turning this on would ask the library for a
 dictionary NObj does not have.

***

### locate

> **locate**: `boolean`

Defined in: [options.ts:475](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L475)

Finding the JSON inside the text (prose, `---`, several fragments). NObj's own switch, mapped
from `NObjOptions.locate`; `false` is the 0.1.x behaviour of reading the whole text as one
document. What locating drops is reported, and NObj forwards that report (`json_text_dropped`).

***

### onDiscard

> **onDiscard**: `"throw"` \| `"report"` \| `"ignore"`

Defined in: [options.ts:479](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L479)

What happens to text the repair gave up. `'report'` keeps it in `RepairResult.discarded`.

***

### onMultiple

> **onMultiple**: `"best"` \| `"last"` \| `"first"` \| `"throw"`

Defined in: [options.ts:477](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L477)

How rival fragments are chosen once locating finds more than one.

***

### stringCaptureStrategy

> **stringCaptureStrategy**: `"conservative"` \| `"aggressive"`

Defined in: [options.ts:469](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L469)

What ends a captured value: at declared keys only, or at any key-shaped text.

***

### unescapedQuotes

> **unescapedQuotes**: `"keep"` \| `"declared"` \| `"lookahead"`

Defined in: [options.ts:501](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L501)

Where a quoted value ends when its own quote was left open. NObj's boundary rules decide that.

***

### wrapArrays

> **wrapArrays**: `boolean`

Defined in: [options.ts:488](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L488)

A record where the contract declares a list is read as one item of it.
