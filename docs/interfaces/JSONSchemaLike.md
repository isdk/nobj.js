[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / JSONSchemaLike

# Interface: JSONSchemaLike

Defined in: [types.ts:11](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/types.ts#L11)

Deliberately loose JSON Schema shape.

NObj reads a practical subset: `type` (incl. unions), `properties`,
`patternProperties`, `additionalProperties`, `items`, `oneOf`/`anyOf`,
`name`, `x-sep`, and contract directives such as `$source`.
`$ref` / `allOf` / `$defs` are **not** resolved by this package — see
`criteria/OPEN-QUESTIONS.md in @isdk/nobj-paper` (known limitation).

## Indexable

> \[`extension`: `string`\]: `any`

## Properties

### additionalProperties?

> `optional` **additionalProperties?**: `boolean` \| `JSONSchemaLike`

Defined in: [types.ts:15](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/types.ts#L15)

***

### anyOf?

> `optional` **anyOf?**: `JSONSchemaLike`[]

Defined in: [types.ts:18](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/types.ts#L18)

***

### items?

> `optional` **items?**: `JSONSchemaLike` \| `JSONSchemaLike`[]

Defined in: [types.ts:16](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/types.ts#L16)

***

### name?

> `optional` **name?**: `string`

Defined in: [types.ts:20](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/types.ts#L20)

Display name used in text instead of the property key.

***

### oneOf?

> `optional` **oneOf?**: `JSONSchemaLike`[]

Defined in: [types.ts:17](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/types.ts#L17)

***

### patternProperties?

> `optional` **patternProperties?**: `Record`\<`string`, `JSONSchemaLike`\>

Defined in: [types.ts:14](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/types.ts#L14)

***

### properties?

> `optional` **properties?**: `Record`\<`string`, `JSONSchemaLike`\>

Defined in: [types.ts:13](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/types.ts#L13)

***

### required?

> `optional` **required?**: `string`[]

Defined in: [types.ts:23](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/types.ts#L23)

***

### type?

> `optional` **type?**: `string` \| `string`[]

Defined in: [types.ts:12](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/types.ts#L12)

***

### x-sep?

> `optional` **x-sep?**: `string` \| `RegExp`

Defined in: [types.ts:22](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/types.ts#L22)

Custom separator for array values (string or RegExp).
