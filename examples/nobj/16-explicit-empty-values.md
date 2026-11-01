<!-- SPDX-License-Identifier: Apache-2.0 -->
<!-- nobj-example
  profile: core-0.1
  source: conformance/OPEN-QUESTIONS.md
-->

# Explicit empty values survive reading (16)

```text
`
A: ""
B: null
`
```

`""` and `null` were written on purpose, so they are read back as written. The empty
rule above is about *absence*, not about emptiness.

## Schema

```json
{
  "type": "object",
  "properties": {
    "A": { "type": "string" },
    "B": { "type": ["string", "null"] }
  }
}
```

## Expected

```json
{ "A": "", "B": null }
```
