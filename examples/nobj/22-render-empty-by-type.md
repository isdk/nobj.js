<!-- SPDX-License-Identifier: Apache-2.0 -->
<!-- nobj-example
  profile: full
  source: conformance/OPEN-QUESTIONS.md
-->

# Writing the empty values of byType (22)

The empty-value switch governs writing as well as reading: what `byType` fills on the way
in is what it writes on the way out — including properties the value lacks entirely — and
the text reads back identically.

## Value

```json
{ "B": "two" }
```

## Schema

```json
{
  "type": "object",
  "properties": {
    "S": { "type": "string" },
    "L": { "type": "array", "items": { "type": "string" } },
    "O": { "type": "object", "properties": { "X": { "type": "string" } } },
    "B": { "type": "string" }
  }
}
```

## Options

```json
{ "emptyValue": "byType" }
```

## Expected

```text
`
S: ""
L: []
O: {}
B: two
`
```
