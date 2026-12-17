[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / CORE\_TRUE\_WORDS

# Variable: CORE\_TRUE\_WORDS

> `const` **CORE\_TRUE\_WORDS**: readonly `string`[]

Defined in: [nobj-parse.ts:104](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/nobj-parse.ts#L104)

Boolean vocabulary, split by profile (D4).

`core-0.1` accepts exactly `true` / `false` (case-insensitive ASCII). Everything else is
left as the source string, so the contract layer reports a type violation instead of the
reader guessing — the same rule that keeps `0644` from becoming 420 and `null` under a
string field from becoming `null`. `full` adds the natural-language spellings an LLM
actually emits in English, and the CJK spellings our CJK key/value support demands.

This table applies to a **declared** `type: boolean` only. An undeclared property reads its type
from `UNTYPED_BASE_LITERALS` below (D22) — otherwise `Flag: 是` and an untyped `V: 是` disagreed,
and the pseudo-JSON channel knew neither word.
