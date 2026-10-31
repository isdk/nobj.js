<!-- nobj-example
  profile: core-0.1
  kind: object
  source: nobj-parse.next.cn.md §5
-->

# Nested array via "- -" markers

```text
`
Matrix:
  - - a1
    - a2
  - - b1
    - b2
`
```

## Schema

```json
{
  "type": "object",
  "properties": {
    "Matrix": {
      "type": "array",
      "items": {
        "type": "array",
        "items": {
          "type": "string"
        }
      }
    }
  }
}
```

## Expected

```json
{
  "Matrix": [
    [
      "a1",
      "a2"
    ],
    [
      "b1",
      "b2"
    ]
  ]
}
```
