<!-- nobj-example
  profile: full
  kind: object
  source: nobj-parse.next.cn.md §6
-->

# oneOf picks the object branch by structure

```text
`
Result:
  Error: FileNotFound
  Code: 404
`
```

## Schema

```json
{
  "type": "object",
  "properties": {
    "Result": {
      "oneOf": [
        {
          "type": "string"
        },
        {
          "type": "object",
          "properties": {
            "Error": {
              "type": "string"
            },
            "Code": {
              "type": "integer"
            }
          }
        }
      ]
    }
  }
}
```

## Expected

```json
{
  "Result": {
    "Error": "FileNotFound",
    "Code": 404
  }
}
```
