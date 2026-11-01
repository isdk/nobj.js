<!-- SPDX-License-Identifier: Apache-2.0 -->
<!-- nobj-example
  profile: full
  source: conformance/OPEN-QUESTIONS.md
-->

# emptyValue: byType fills the type-specific empty (20)

```text
`
S:
L:
O:
Flag:
B: two
`
```

`emptyValue: "byType"` writes the declared type's empty value: `""` for a string, `[]`
for an array, `{}` for an object. `boolean` / `integer` / `number` have no agreed empty,
so those keys fall back to `drop`.

## Schema

```json
{
  "type": "object",
  "properties": {
    "S": { "type": "string" },
    "L": { "type": "array", "items": { "type": "string" } },
    "O": { "type": "object", "properties": { "X": { "type": "string" } } },
    "Flag": { "type": "boolean" },
    "B": { "type": "string" }
  }
}
```

## Options

```json
{ "emptyValue": "byType" }
```

## Expected

```json
{ "S": "", "L": [], "O": {}, "B": "two" }
```
