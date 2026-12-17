[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / JsonKeyMatchSpec

# Interface: JsonKeyMatchSpec

Defined in: [options.ts:448](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L448)

`keyNames` in the shape `@isdk/json-repair` reads. The two libraries name the same permission
differently (`keyNames` / `keyMatching`), so the mapping is written once, here, and states every
field: inheriting the repair library's `true` would silently add its separator set and drop the
Schema's display names, which is exactly the drift ruling D14 forbids.

`displayName` has no counterpart form: a name the Schema declares under `name` is not a spelling
the repair may guess, so it travels as a declared `aliases` entry instead.

## Properties

### aliases

> **aliases**: `Record`\<`string`, readonly `string`[]\>

Defined in: [options.ts:454](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L454)

Canonical property name -> the other spellings the Schema declares for it.

***

### forms

> **forms**: readonly (`"case"` \| `"separators"`)[]

Defined in: [options.ts:450](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L450)

The forms the repair folds itself. `displayName` is not one of them - see `aliases`.

***

### separators

> **separators**: readonly `string`[]

Defined in: [options.ts:452](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L452)

NObj's separator characters, not the repair library's default set.
