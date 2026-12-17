[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / settleEmptyMembersByType

# Function: settleEmptyMembersByType()

> **settleEmptyMembersByType**(`value`, `schema`, `members`, `options`): `void`

Defined in: [nobj-value.ts:151](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/nobj-value.ts#L151)

Settle the members the repair library was told about and given nothing for, one by one (ruling D27).

`emptyValue: 'byType'` is the mode the library's switch cannot state: it is one setting for a whole
document, while "what does an empty value of *this* type look like" is a question about the Schema.
The library therefore names the members it settled — path, key, and whether a value was written or
the text ran out behind the key — and the answer is applied here, with the same table the line
channel uses ([emptyValueFor](emptyValueFor.md)), so a member left empty means the same thing whichever channel
read it. A type with no empty shape falls back to drop here too, which is what the line channel does.

Walked back to front, as the library's own settling does: dropping a list element must not move the
position a later-recorded element was named at.

## Parameters

### value

`any`

### schema

[`JSONSchemaLike`](../interfaces/JSONSchemaLike.md) \| `undefined`

### members

readonly `EmptyMember`[] \| `undefined`

### options

[`ResolvedNObjOptions`](../interfaces/ResolvedNObjOptions.md)

## Returns

`void`
