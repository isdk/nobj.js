<!-- SPDX-License-Identifier: Apache-2.0 -->
<!-- nobj-example
  profile: core-0.1
  source: conformance/OPEN-QUESTIONS.md
-->

# Writing the core-0.1 shape (21)

The writer produces the same shape the core reader consumes: `Key: value`, `- ` list
items, two-space indent, no flow (`[a, b]` / `{x: 1}`) and no YAML block scalars. A
string that would be misread is quoted — here the comma in `Addr`.

## Value

```json
{
  "Name": "Alice",
  "Age": 30,
  "Active": true,
  "Tags": ["coding", "typescript"],
  "Addr": "五道口, 北京"
}
```

## Schema

```json
{
  "type": "object",
  "properties": {
    "Name": { "type": "string" },
    "Age": { "type": "integer" },
    "Active": { "type": "boolean" },
    "Tags": { "type": "array", "items": { "type": "string" } },
    "Addr": { "type": "string" }
  }
}
```

## Options

```json
{ "profile": "core-0.1" }
```

## Expected

```text
`
Name: Alice
Age: 30
Active: true
Tags:
  - coding
  - typescript
Addr: "五道口, 北京"
`
```
