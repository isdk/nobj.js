<!-- SPDX-License-Identifier: Apache-2.0 -->
<!-- nobj-example
  profile: core-0.1
  source: conformance/OPEN-QUESTIONS.md
-->

# Undeclared keys are kept (12) — after the declared ones

```text
`
A: one
Zzz: noise
`
```

Declared keys first, then an undeclared key: the pair enters the result.
`additionalProperties` defaults to true (conformance/OPEN-QUESTIONS.md, D2).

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

## Expected

```json
{ "A": "one", "Zzz": "noise" }
```
