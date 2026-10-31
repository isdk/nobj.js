<!-- nobj-example
  profile: full
  kind: object
  source: nobj-parse.next.cn.md §1
-->

# Key-value object with markdown emphasis

```text
`
**Name**: Alice
**Age**: 30
`
```

## Schema

```json
{
  "type": "object",
  "properties": {
    "Name": {
      "type": "string"
    },
    "Age": {
      "type": "integer"
    }
  }
}
```

## Expected

```json
{
  "Name": "Alice",
  "Age": 30
}
```
