[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / REPAIR\_EMPTY\_VALUE

# Variable: REPAIR\_EMPTY\_VALUE

> `const` **REPAIR\_EMPTY\_VALUE**: `Record`\<[`EmptyValueMode`](../type-aliases/EmptyValueMode.md), [`JsonRepairEmptyValueMode`](../type-aliases/JsonRepairEmptyValueMode.md)\>

Defined in: [options.ts:540](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L540)

NObj's four modes onto the library's three (ruling D26): the pseudo-JSON rung honours `emptyValue`
for the shapes the library can express, so a member left empty answers the same way whichever
channel read it. `byType` goes to `'keep'` — the answer that loses nothing — and the per-type shapes
are applied afterwards from the members the library names (`settleEmptyMembersByType`, ruling D27).
A library build that names no members (`0.3.0` as published) loses that half in silence, so the floor is
`0.3.1`, the release that carries both switches; the tripwire in
`test/nobj-empty-value-channels.test.ts` asks the dependency for them by name.
