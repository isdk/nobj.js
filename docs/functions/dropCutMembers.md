[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / dropCutMembers

# Function: dropCutMembers()

> **dropCutMembers**(`value`, `members`): `void`

Defined in: [nobj-value.ts:195](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/nobj-value.ts#L195)

Remove the members a cut created — the ones the repair marks `created: false`, "the input simply ran
out behind the key" (ruling D28).

`emptyValue` answers what a member the model named and left empty should hold. It says nothing about
a member the output never reached: `null` / `""` / `[]` there read like an answer the model never
gave. Removed back to front, as [settleEmptyMembersByType](settleEmptyMembersByType.md) does — taking one list element out
must not move the positions the repair recorded after it.

## Parameters

### value

`any`

### members

readonly `EmptyMember`[]

## Returns

`void`
