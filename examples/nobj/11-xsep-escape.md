<!-- nobj-example
  profile: full
  kind: object
  source: nobj-parse.next.cn.md 特性详解 C
-->

# x-sep with escaping and bracket protection

```text
`item1\;stillItem1; (item2-a; item2-b); [item3-a; item3-b]`
```

## Schema

```json
{
  "type": "array",
  "x-sep": ";",
  "items": {
    "type": "string"
  }
}
```

## Expected

```json
[
  "item1;stillItem1",
  "(item2-a; item2-b)",
  "item3-a; item3-b"
]
```
