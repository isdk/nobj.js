<!-- nobj-example
  profile: full
  kind: object
  source: nobj-parse.next.cn.md §4
-->

# Implicit object array from a repeated key

```text
`
ID: 1
Value: Alpha

ID: 2
Value: Beta
`
```

## Schema

```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "ID": {
        "type": "integer"
      },
      "Value": {
        "type": "string"
      }
    }
  }
}
```

## Expected

```json
[
  {
    "ID": 1,
    "Value": "Alpha"
  },
  {
    "ID": 2,
    "Value": "Beta"
  }
]
```
