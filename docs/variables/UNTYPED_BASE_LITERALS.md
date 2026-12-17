[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / UNTYPED\_BASE\_LITERALS

# Variable: UNTYPED\_BASE\_LITERALS

> `const` **UNTYPED\_BASE\_LITERALS**: `Map`\<`string`, `boolean` \| `null`\>

Defined in: [nobj-parse.ts:121](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/nobj-parse.ts#L121)

The closed set a value may take a type from when the contract declares none (D22) — one set, read
the same way by both channels: what JSON itself spells, and nothing that needs a dictionary.

`None`, `nil`, `undefined`, `yes`, `是`, `TRUE` are words; recognising them takes a table, and the
reader makes no dictionary guesses (D4/D6). Those tables stay where they belong: a declared
`type: boolean` still reads them (D4). `parseOneOf` below is the other place a null word is
consulted, to choose among *declared* candidates rather than to type an undeclared value — and it
reports that shortcut as `candidate_choice` / `why: 'null_word'` so the guess is auditable (D23).
