<!-- SPDX-License-Identifier: Apache-2.0 -->
<!-- nobj-example
  profile: full
  source: conformance/OPEN-QUESTIONS.md
-->

# Writing null only where the schema allows it (23)

## Value

```json
{ "B": "two" }
```

## Schema

```json
{
  "type": "object",
  "properties": {
    "A": { "type": ["string", "null"] },
    "B": { "type": "string" }
  }
}
```

## Options

```json
{ "emptyValue": "null" }
```

## Expected

```text
`
A: null
B: two
`
```
