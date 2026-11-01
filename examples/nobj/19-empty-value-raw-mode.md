<!-- SPDX-License-Identifier: Apache-2.0 -->
<!-- nobj-example
  profile: full
  source: conformance/OPEN-QUESTIONS.md
-->

# emptyValue: raw keeps the source text (19)

```text
`
A:
B: two
`
```

`emptyValue: "raw"` keeps whatever followed the colon. Here nothing followed it, so the
source text is empty and becomes `""`; no type mapping is applied.

## Schema

```json
{
  "type": "object",
  "properties": {
    "A": { "type": "string" },
    "B": { "type": "string" }
  }
}
```

## Options

```json
{ "emptyValue": "raw" }
```

## Expected

```json
{ "A": "", "B": "two" }
```
