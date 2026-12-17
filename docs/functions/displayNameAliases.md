[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / displayNameAliases

# Function: displayNameAliases()

> **displayNameAliases**(`schema`, `forms?`, `into?`, `seen?`): `Record`\<`string`, readonly `string`[]\>

Defined in: [key-matching.ts:123](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/key-matching.ts#L123)

The display names a Schema declares, in the shape `@isdk/json-repair` calls `aliases`:
canonical name -> the other spellings the text may use for it. Collected across every level,
because the repair applies an entry only where its canonical name is declared there.

The pseudo-JSON channel reads the same document as the line parser, so it has to be told which
names are declared spellings; leaving them out would make one channel know the Schema's `name`
keyword and the other not (ruling D14).

## Parameters

### schema

`any`

### forms?

[`ResolvedKeyNames`](../type-aliases/ResolvedKeyNames.md) = `ALL_FORMS`

### into?

`Record`\<`string`, readonly `string`[]\> = `{}`

### seen?

`WeakSet`\<`object`\> = `...`

## Returns

`Record`\<`string`, readonly `string`[]\>
