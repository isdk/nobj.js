<!-- nobj-example
  profile: full
  kind: object
  source: nobj-parse.next.cn.md 特性详解 A
-->

# x-sep with a regular-expression separator

```text
`item1; item2 | item3`
```

## Schema

```json
{
  "type": "array",
  "x-sep": "/[;|]/",
  "items": {
    "type": "string"
  }
}
```

## Expected

```json
[
  "item1",
  "item2",
  "item3"
]
```
