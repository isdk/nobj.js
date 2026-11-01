<!-- SPDX-License-Identifier: Apache-2.0 -->
<!-- nobj-example
  profile: core-0.1
  source: conformance/OPEN-QUESTIONS.md
-->

# A key with no value yields an absent key (15)

```text
`
A:
B: two
`
```

`A:` carries no value. The key is **not written at all** — not `null`, not `""`, not a
key holding `undefined` (conformance/OPEN-QUESTIONS.md, D3).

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
{ "B": "two" }
```
