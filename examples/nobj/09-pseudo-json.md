<!-- nobj-example
  profile: full
  kind: object
  source: nobj-parse.next.cn.md §8
-->

# Pseudo-JSON with markdown bullets, quotes and trailing commas

```text
`
  * "scores": [
    * {
      "name": "提供法国2023年GDP数据",
      "score": 0,
      "evidence": "未提供具体数字。"
    }
  ],
  * "answer": "未找到相关数据。",
`
```

## Schema

```json
{
  "type": "object",
  "properties": {
    "scores": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "name": {
            "type": "string"
          },
          "score": {
            "type": "integer"
          },
          "evidence": {
            "type": "string"
          }
        }
      }
    },
    "answer": {
      "type": "string"
    }
  }
}
```

## Expected

```json
{
  "scores": [
    {
      "name": "提供法国2023年GDP数据",
      "score": 0,
      "evidence": "未提供具体数字。"
    }
  ],
  "answer": "未找到相关数据。"
}
```
