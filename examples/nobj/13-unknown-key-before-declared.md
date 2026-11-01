<!-- SPDX-License-Identifier: Apache-2.0 -->
<!-- nobj-example
  profile: core-0.1
  source: conformance/OPEN-QUESTIONS.md
-->

# Undeclared keys are kept (13) — before the declared ones: line dropped

```text
`
Zzz: noise
A: one
`
```

Known limitation, pinned as normative: a key that is not declared is only recognized
once the parser has a declared sibling to compare indentation against. Above the
declared keys the line cannot be attributed, so it is dropped.

## Schema

```json
{
  "type": "object",
  "properties": {
    "A": { "type": "string" }
  }
}
```

## Expected

```json
{ "A": "one" }
```
