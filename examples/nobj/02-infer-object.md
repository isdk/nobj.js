<!-- nobj-example
  profile: full
  kind: object
  source: nobj-parse.next.cn.md §2 A
-->

# additionalProperties:true infers an object

```text
`key1: v1
key2: v2`
```

## Schema

```json
{
  "additionalProperties": true
}
```

## Expected

```json
{
  "key1": "v1",
  "key2": "v2"
}
```
