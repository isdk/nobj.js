<!-- nobj-example
  profile: full
  kind: object
  source: nobj-parse.next.cn.md §2 B
-->

# Inference is all-or-nothing and falls back to a string

```text
`key1: v1
Not a key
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
"key1: v1\nNot a key\nkey2: v2"
```
