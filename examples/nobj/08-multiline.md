<!-- nobj-example
  profile: core-0.1
  kind: object
  source: nobj-parse.next.cn.md §7
-->

# Multi-line string continuation by indentation

```text
`
Description: This is a
  multi-line string
  that belongs to Description.
Status: Active
`
```

## Schema

```json
{
  "type": "object",
  "properties": {
    "Description": {
      "type": "string"
    },
    "Status": {
      "type": "string"
    }
  }
}
```

## Expected

```json
{
  "Description": "This is a\nmulti-line string\nthat belongs to Description.",
  "Status": "Active"
}
```
