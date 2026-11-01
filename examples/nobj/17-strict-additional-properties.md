<!-- SPDX-License-Identifier: Apache-2.0 -->
<!-- nobj-example
  profile: full
  source: conformance/OPEN-QUESTIONS.md
-->

# additionalProperties:false drops undeclared keys and reports them (17)

```text
`
A: one
Zzz: noise
`
```

Only an explicit `additionalProperties: false` rejects undeclared keys. The dropped key
is reported through `options.onDiagnostic` — reading stays silent otherwise.

## Schema

```json
{
  "type": "object",
  "properties": {
    "A": { "type": "string" },
    "B": { "type": "string" }
  },
  "additionalProperties": false
}
```

## Options

```json
{ "profile": "full" }
```

## Expected

```json
{ "A": "one" }
```

## Diagnostics

```json
[{ "code": "dropped_key", "key": "Zzz", "line": 2 }]
```
