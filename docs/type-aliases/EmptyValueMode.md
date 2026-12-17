[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / EmptyValueMode

# Type Alias: EmptyValueMode

> **EmptyValueMode** = `"drop"` \| `"null"` \| `"raw"` \| `"byType"`

Defined in: [options.ts:29](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L29)

How a key that appears in the text/value but carries no value is expressed.

- `'drop'`   — the key is not written at all (the only behaviour defined by `core-0.1`)
- `'null'`   — `null`, but only when the schema permits null (otherwise falls back to `'drop'`)
- `'raw'`    — the source text as-is; an empty block yields `''` (never invents a container)
- `'byType'` — the declared type's empty value: `string → ''`, `array → []`, `object → {}`;
               `boolean` / `integer` / `number` have no safe empty value and fall back to `'drop'`
