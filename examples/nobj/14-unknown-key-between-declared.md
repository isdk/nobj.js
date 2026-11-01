<!-- SPDX-License-Identifier: Apache-2.0 -->
<!-- nobj-example
  profile: core-0.1
  source: conformance/OPEN-QUESTIONS.md
-->

# Undeclared keys are kept (14) — between the declared ones: absorbed

```text
`
A: one
Zzz: noise
B: two
`
```

Known limitation, pinned as normative: an undeclared key between two declared keys is
read as a continuation line of the previous value rather than as a new pair.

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
{ "A": "one\nZzz: noise", "B": "two" }
```
