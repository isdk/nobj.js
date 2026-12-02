# NObj 解析器：下一代自然语言对象解析器

> 本文描述 `@isdk/nobj` 的解析器 `src/nobj-parse.ts`（入口 `NObjParseNext`），原先住在 `@isdk/ai-tool-agent/src/libs/ai-script/src/nobj-parse.ts`。
> 解析之外还有两层共用同一套 `options`：`adjustNObjValue(value, schema, options)`（value → value）与 `stringifyNObj(value, schema, options)`（value → 文本）。
> 档位（`options.profile: 'core-0.1' | 'full'`）与 `emptyValue` / `skipDirectives` / `onDiagnostic` / `fillMissing` 的语义见 `@isdk/nobj-paper` 的 `criteria/OPEN-QUESTIONS.md`。

这是一套基于 **递归向下分析 (Recursive Descent)** 和 **锚点切片 (Anchor Slicing)** 算法的自然语言对象解析器。它把非结构化的自然语言文本（如 LLM 的输出）根据指定的 JSON Schema 转换为结构化的 JavaScript 对象。

## 核心设计理念

与传统基于全局正则表达式的解析器不同，NObj-Parse Next 采用以下策略：

1. **Schema 驱动 (Schema-Guided):** 解析过程严格遵循 JSON Schema 的结构，递归地深入处理嵌套对象和数组。
2. **锚点定位 (Anchor-based):** 使用 Schema 中的属性键（Keys）作为锚点，将文本切分为不同的逻辑块。
3. **缩进感知 (Indent-Aware):** 在剥离 Key 或列表标记后，系统会自动重新计算内容的**有效缩进**。这确保了在解析嵌套结构（如嵌套数组 `- - item`）时，子解析器能获得准确的上下文元数据。
4. **严格推断 (Strict Inference):** 当 Schema 信息不足（如未指定 `type`）时，解析器会根据内容特征自动推断最合适的结构（对象或字符串），并采用“全有或全无”原则确保推断的准确性。
5. **递归下降 (Recursive Descent):** 每个切分出来的逻辑块再根据其子 Schema 进行递归解析，天然支持深度嵌套。

## 主要特性

- **动态属性支持:** 支持 `additionalProperties`（解析任意键值对）和 `patternProperties`（正则匹配动态键）。
- **智能对象推断:** 当 `type` 缺失时，通过检测同级缩进行是否全部符合 `key: value` 格式来自动推断对象结构。
- **深度嵌套支持:** 完美支持对象、数组、多维数组的任意嵌套组合。
- **智能列表识别:** 支持显式列表标记（`-`, `*`, `1.`）、重复键名生成的隐式列表以及行内逗号分隔列表。
- **Markdown 友好:** 自动处理 `**Key**: value`、`### Header` 等 Markdown 噪音。
- **混合格式与 JSON 噪音清理:** 能够识别并清理混合在自然语言中的 JSON 结构性干扰（如尾随逗号 `,`、包裹内容的花括号 `{}` 和中括号 `[]`），即使 LLM 输出的是伪 JSON 格式也能精准解析。
- **推测性解析 (oneOf/anyOf):** 支持多选类型，自动根据文本特征匹配最合适的子 Schema。
- **自定义数组分隔符 (`x-sep`):** 允许在数组 Schema 中显式指定分隔符（字符串或正则），支持嵌套保护和转义处理。

## 主要特性详解

### 1. 自定义数组分隔符 (`x-sep`)

在数组 Schema 中，可以通过 `x-sep` 属性显式指定元素的分隔符。这在处理非标准列表格式（如分号分隔、竖线分隔或复杂的正则分隔）时非常有用。

#### 特性说明

- **强一致性**：一旦指定了 `x-sep`，解析器将不再尝试推断 Markdown 列表或隐式对象列表，而是严格按照该分隔符进行切分。
- **支持类型**：支持字符串（`string`）或正则表达式（`RegExp`）。
- **嵌套保护**：解析器在分割时会自动识别并保护引号（`""`, `''`）及各类括号（`()`, `[]`, `{}`）内部的内容，确保它们不会被错误分割。
- **转义支持**：支持使用反斜杠 `\` 转义分隔符（如 `\;`），解析器在分割时会跳过转义的分隔符；**切分完成后**，那个护住分隔符的反斜杠被去掉（`a\;b` → `a;b`）。它只是切分器的语法：除分隔符之外的反斜杠（`c\d`、`C:\Users`）是内容，不删。
- **单行多属性支持**：如果数组项是对象类型（`object`），解析器在按 `x-sep` 分割出单项后，还会尝试按常见的属性分隔符（如逗号 `,`、中文逗号 `，`、顿号 `、` 或换行符）进一步将该项拆分为多行，从而支持在单行内解析多个 `key: value` 对。

#### 示例

**A. 基础分隔符与正则**

```typescript
const text = 'item1; item2 | item3'
const schema = {
  type: 'array',
  'x-sep': /[;|]/,
  items: { type: 'string' },
}
// 结果: ["item1", "item2", "item3"]
```

**B. 单行多属性对象数组**

```typescript
const text = 'name: Alice, age: 30 | name: Bob, age: 25'
const schema = {
  type: 'array',
  'x-sep': '|',
  items: {
    type: 'object',
    properties: {
      name: { type: 'string' },
      age: { type: 'number' },
    },
  },
}
// 结果: [{ name: 'Alice', age: 30 }, { name: 'Bob', age: 25 }]
```

**C. 嵌套保护与转义**

```typescript
const text = 'item1\\;stillItem1; (item2-a; item2-b); [item3-a; item3-b]'
const schema = {
  type: 'array',
  'x-sep': ';',
  items: { type: 'string' },
}
// 结果: ["item1;stillItem1", "(item2-a; item2-b)", "item3-a; item3-b"]
// 注意: () 会被保留，而 [] 根据 nobj 的清洗规则会被视为噪声剥离。
```

## 使用示例

### 1. 基础对象解析 (Key-Value)

```typescript
const text = `
**Name**: Alice
**Age**: 30
`

const schema = {
  type: 'object',
  properties: {
    Name: { type: 'string' },
    Age: { type: 'integer' },
  },
}

const result = NObjParseNext(text, schema)
// { Name: 'Alice', Age: 30 }
```

### 2. 动态属性与自动推断 (Strict Inference)

```typescript
const schema = { additionalProperties: true }

// 场景 A: 全是键值对 -> 推断为对象
const textA = 'key1: v1\nkey2: v2'
NObjParseNext(textA, schema) // { key1: 'v1', key2: 'v2' }

// 场景 B: 包含非键值行 -> 退回到字符串
const textB = 'key1: v1\nNot a key\nkey2: v2'
NObjParseNext(textB, schema) // "key1: v1\nNot a key\nkey2: v2"
```

### 3. 行内逗号分隔列表

```typescript
const text = 'Tags: coding, typescript, ai'

const schema = {
  type: 'object',
  properties: {
    Tags: { type: 'array', items: { type: 'string' } },
  },
}

const result = NObjParseNext(text, schema)
// { Tags: ['coding', 'typescript', 'ai'] }
```

### 4. 隐式对象列表 (重复键名)

当 LLM 输出了多个对象但没有使用 `-` 标记时，解析器通过识别重复出现的键名（如 `ID`）来切分数组项。

```typescript
const text = `
ID: 1
Value: Alpha

ID: 2
Value: Beta
`

const schema = {
  type: 'array',
  items: {
    type: 'object',
    properties: {
      ID: { type: 'integer' },
      Value: { type: 'string' },
    },
  },
}
// [ { ID: 1, Value: 'Alpha' }, { ID: 2, Value: 'Beta' } ]
```

### 5. 深度嵌套与多维数组

```typescript
const text = `
Matrix:
  - - a1
    - a2
  - - b1
    - b2
`

const schema = {
  type: 'object',
  properties: {
    Matrix: {
      type: 'array',
      items: { type: 'array', items: { type: 'string' } },
    },
  },
}
// { Matrix: [ ['a1', 'a2'], ['b1', 'b2'] ] }
```

### 6. 多选类型解析 (oneOf)

解析器会根据文本特征（如是否存在特定属性键）来决定使用哪个子 Schema。

```typescript
const text = `
Result:
  Error: FileNotFound
  Code: 404
`

const schema = {
  type: 'object',
  properties: {
    Result: {
      oneOf: [
        { type: 'string' },
        {
          type: 'object',
          properties: {
            Error: { type: 'string' },
            Code: { type: 'integer' },
          },
        },
      ],
    },
  },
}
// { Result: { Error: 'FileNotFound', Code: 404 } }
```

### 7. 多行文本处理 (缩进感知)

解析器通过缩进来确定多行文本的归属。

```typescript
const text = `
Description: This is a
  multi-line string
  that belongs to Description.
Status: Active
`

const schema = {
  type: 'object',
  properties: {
    Description: { type: 'string' },
    Status: { type: 'string' },
  },
}
```

### 8. 混合 Markdown 与 JSON 结构 (Mixed Parsing)

能够处理混合了引号、尾随逗号、以及被中括号包裹的列表项等复杂情况。

```typescript
const text = `
  * "scores": [
    * {
      "name": "提供法国2023年GDP数据",
      "score": 0,
      "evidence": "未提供具体数字。"
    }
  ],
  * "answer": "未找到相关数据。",
`

const schema = {
  type: 'object',
  properties: {
    scores: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          score: { type: 'integer' },
          evidence: { type: 'string' },
        },
      },
    },
    answer: { type: 'string' },
  },
}
// { scores: [{ name: "提供法国2023年GDP数据", score: 0, evidence: "未提供具体数字。" }], answer: "未找到相关数据。" }
```

## 核心算法细节

### 1. 预处理 (Preprocessing)

系统首先将文本拆分为带有元数据的 `Line` 对象，记录每一行的缩进深度、列表项状态、原始索引等。

### 2. 锚点切片 (Anchor Slicing)

在 `parseObject` 中，解析器首先扫描所有已知的 `properties` 键作为主锚点，然后扫描符合通用 `key: value` 模式的动态键作为次要锚点。文本被切分为多个块，每个块包含一个键及其后续的所有内容（直到下一个锚点或缩进减少）。

### 3. 状态继承与更新

这是处理嵌套的核心：当剥离一个 Key 或列表标记时，系统会自动重新计算内容的**有效缩进**。这使得子层级的解析器始终能看到相对于其父容器的“清洁”文本和准确的缩进。

### 4. 严格推断逻辑

为了防止误判，自动推断对象时遵循以下规则：

1. 确定“基准缩进”（第一行有效键的缩进）。
2. 检查所有处于该缩进级别的行。
3. 如果**所有**这些行都能匹配键名正则，则确认推断为对象。
4. 只要有一行不匹配，推断失败，整体作为字符串返回。

### 5. 结构化噪音清理 (Structural Noise Cleaning)

为了应对 LLM 经常输出的“伪 JSON”（带有引号、尾随逗号、花括号等干扰），`parsePrimitive` 采用了两段式清理：

1. **外部噪音剥离**: 使用正则表达式移除开头和结尾的所有 JSON 结构字符（如 `[`, `{`, `}`, `]`, `,`）及换行符。
2. **引号剥离**: 识别并移除内容两侧的引号。
3. **二次噪音剥离**: 针对引号内部可能嵌套的结构字符（如 `"content"},`）进行二次清理，确保提取出的是纯净的值内容。

在 `parseArray` 中，系统还会自动忽略顶层的 `[` 和 `]` 行，从而准确识别其内部的 Markdown 列表项。

## 开发与调试

- **单元测试:**
  - `nobj-parse.next.test.ts`: 基础逻辑。
  - `nobj-parse.next.full.test.ts`: 全量兼容性测试。
  - `nobj-parse.next.additionalProperties.test.ts`: 动态属性与推断逻辑专项测试。
  - `nobj-parse.next.edge-cases.test.ts`: 复杂嵌套与边界情况测试。

---

_注意：本解析器采用纯粹的递归分析思路，不依赖复杂的全局状态，具有极高的可预测性和扩展性。_
