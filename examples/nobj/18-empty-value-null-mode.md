<!-- SPDX-License-Identifier: Apache-2.0 -->
<!-- nobj-example
  profile: full
  source: conformance/OPEN-QUESTIONS.md
-->

# emptyValue: null writes null where the schema allows it (18)

```text
`
A:
B: two
`
```

`emptyValue: "null"` turns an absent value into an explicit `null`, but only for a
property whose schema permits `null` — otherwise it falls back to `drop`.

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

```json
{ "A": null, "B": "two" }
```
