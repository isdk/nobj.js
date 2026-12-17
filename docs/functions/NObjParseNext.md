[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / NObjParseNext

# Function: NObjParseNext()

> **NObjParseNext**(`text`, `schema`, `options?`): `Promise`\<`any`\>

Defined in: [nobj-parse.ts:164](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/nobj-parse.ts#L164)

Main entry point for the next-generation NObj parser.
It uses a schema-guided recursive descent approach to parse structured natural language text.

## Parameters

### text

`string`

The natural language text to parse.

### schema

`any`

The JSON Schema defining the expected structure.

### options?

[`NObjOptions`](../interfaces/NObjOptions.md) = `{}`

Optional parsing configuration.

## Returns

`Promise`\<`any`\>

The parsed object or array.
