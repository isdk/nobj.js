<!-- nobj-example
  profile: full
  kind: object
  source: nobj-parse.next.cn.md §3
-->

# Inline comma-separated array

```text
`Tags: coding, typescript, ai`
```

## Schema

```json
{
  "type": "object",
  "properties": {
    "Tags": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  }
}
```

## Expected

```json
{
  "Tags": [
    "coding",
    "typescript",
    "ai"
  ]
}
```
