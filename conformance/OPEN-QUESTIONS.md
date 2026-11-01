<!-- SPDX-License-Identifier: Apache-2.0 -->

# 规范问题：已裁决（2026-11）

来源：`REPORT.md` 里的三条实现间分歧。两个实现（`nobj-ref` = JS 参考实现，`nobj-py` = 独立编写的 Python 实现）在 `core-0.1` 上全部通过**已裁决**的用例，这三条曾是规范没写清楚的地方，现已裁决。

**裁决之后：改 `examples/nobj/`（语料是生成物）与规范文档，再改实现。不得改语料迁就实现。**

## D1 — 行内逗号切分：`core` 不切，`full` 才切

- 实现以 `options.profile` 门控，取值与档位 ID **完全同名**：`'core-0.1' | 'full'`（已导出常量 `PROFILE_CORE` / `PROFILE_FULL`），**默认 `'full'`**，引擎行为不变。
- 一致性套件的 runner 直接把语料的档位传下去：`options = { profile: c.profile, ...c.options }`，不引入第二套命名。
- 语料 `core-arr-003` 期望改为 `{"Tags":"coding, typescript"}`，与 `nobj-py` 一致，并从探针转为计分项。

**顺带纠正文档里的错误理由**：切分只在 schema 声明 `type: array` 时发生。`Address: 五道口, 北京`（schema 是 `string`）实测**不切**，所以"地址/句子里的逗号必错"这个反例无效。残余风险只有一种：schema 声明数组、但逗号属于内容（`Names: 张三, 李四` 想表达一个整体）。

## D2 — 未声明键进入结果（数据保真优先）

`properties` 未声明但出现在文本中的键：按 `additionalProperties` **缺省为 `true`** 处理，键与值原样进结果对象（值按其自身结构解析）。

只有显式 `additionalProperties: false` 才丢弃，且此时**必须**在 `full` 档通过 `options.onDiagnostic` 报告：`{ code: 'dropped_key', key, line }`。

**理由**：LLM 经常自行附加关键信息，这些信息应流向下一个 LLM，不该被解析器吞掉；消费方代码只读自己声明的字段即可。

### 已知限制（本期不解决，规范必须写明）

未声明键只在**出现在所有已声明键之后、且缩进相同**时才成为独立字段。其它位置：

| 未声明键的位置 | 行为 |
|---|---|
| 已声明键之后（同缩进） | 独立字段 |
| 已声明键**之前** | 该行被丢弃 |
| 夹在两个已声明键**之间** | 并入前一个已声明键的值（数据不丢，结构不猜） |
| 键名含空格（`My Key: x`） | 不识别为键，并入前一个值 |

这个位置限制是**权衡**：放宽会把散文里的冒号（`http://x: y`、`Note that: x`）误判成字段，分析歧义难以判定。留待以后有更好方案时解决；在此之前语料要把三种位置都钉住，规范文档要明写。

## D3 — 空值 = 缺键

键出现但无值（也无续行）时，结果对象里**不写入该键**：`Object.keys`、`in`、JSON 三者必须一致。

**不允许**出现"键存在、值为 `undefined`"——那是 JS 独有状态，跨语言（JSON / YAML / Python）无法表达，且被 `JSON.stringify` 的一致性比较掩盖。

| 输入 | 结果 |
|---|---|
| `A:` | `{}`（无键） |
| `A: ""` | `{"A":""}` |
| `A: null` | `{"A":null}` |
| 文本里没写 `A` | 无键 |

语料 `core-obj-004` 期望 `{}`，标题改为 "key with empty value yields an absent key"。

### `full` 档开关 `options.emptyValue`

默认 `'drop'`（= `core` 的唯一行为）。把空字段喂给下一个 LLM 会诱导它编造内容，所以默认省略。

| 值 | 语义 |
|---|---|
| `'drop'` | 不写键（默认） |
| `'null'` | 一律 `null` |
| `'raw'` | 保留键，值为原文（无内容 → `""`；不做类型映射） |
| `'byType'` | 按声明类型给空值：`string→""`、`array→[]`、`object→{}`；`boolean/integer/number` **回落为 `'drop'`**（无安全空值） |

约束：

- 开关属 **`full`** 档；`core` 档忽略它，恒为 `'drop'`。
- 开关**只对"文本中出现但无值"的键生效**，绝不凭空补字段（缺键仍是缺键）。
- 开关同时作用于**渲染侧**（`NObjFormat.format` → `stringifyYaml`）：实测 `stringifyYaml` 丢 `undefined` 键、保留 `""`/`null`/`[]`/`{}`。只开解析侧则"保留空值"在下一轮 prompt 里不可见。
- 相关边界（本期不动，规范写明"列表项标记后必须有内容"）：空列表项 `- ` 现在使整块退化为字符串。

## 已裁决 — `drop` 只管"缺"，不管"空"

`emptyValue: 'drop'`（默认，也是 `core-0.1` 唯一规定的行为）**只处理缺**：文本里键出现但没有值，或对象里值就是 `undefined`。文本/数据里**显式写出**的 `""`、`[]`、`{}` 一律保留 —— `A: ""` → `A: ""`。

想按"空值"裁剪数据（例如喂给下一个 LLM 之前，空字段会诱导它编造），用 helper，而不是改规范语义：

```ts
pruneEmptyValues(value, {
  maxDepth,          // 根容器为第 1 层；0 = 不裁剪；默认不限
  includeNull,       // 默认 false：null 是"显式空"，语义上与"缺"不同
  includeZero,       // 默认 false
  includeFalse,      // 默认 false —— false 永远不是空
  whitespaceIsBlank, // 默认 true：'   ' 视为空串
  keep,              // 永不裁剪的键
})
```

裁完变空的容器自身也被裁（`[{ note: '' }]` 整条消失）；根容器例外，塌成 `{}` / `[]`。

## 已裁决 — 两条实现细则（原计划的措辞没说清）

1. **`emptyValue: 'null'` 只在 schema 允许 null 时生效**，否则回落 `drop`。"允许 null" 用 JSON Schema 原生语义：`type: 'null'` 或 `type: ['string','null']`；无 `type`、schema 未知（如 `additionalProperties: {}`）视为允许。**理由**：给 `type: 'string'` 的字段写 `Key: null`，读侧会读成字符串 `"null"`（实测），往返性质会烂。
2. **`core-0.1` 下 `core-arr-003` 的形状**：schema 声明数组、但文本里没有显式列表标记时，返回**单个值**（不是单元素数组）。结果类型故意与 schema 不符，由契约层报违例——这就是"core 不猜"的含义。

## 写侧的默认参数（默认，不是固化）

| 参数 | 默认（= `core-0.1` 写侧形状） | 说明 |
|---|---|---|
| `objectPrefix` | `''` | 裸 `Key: value` |
| `arrayPrefix` | `'-'` | 块形式列表 |
| `indent` | `2` | 缩进 |
| `inlineStyle` | `'never'` | 禁 flow 形式 `[a, b]` / `{x: 1}`（读不回来） |
| `stringQuoting` | `'auto'` | 只在需要保护读取时加引号（含逗号的串会被加引号） |

调用方可覆盖任一参数；`textify` 自己的默认（`objectPrefix:'*'`、`inlineStyle:'auto'`）**不**满足往返，实测只有 8/10。

## 契约层边界

解析器**永不** apply `default`、**永不**报 `required` 或类型违例。

已定做法：`NObjFormat.parse` 侧提供可选 `options.validate`（ajv，含 `useDefaults`）。D1 在 core 下 `Tags` 得到 `string` 而 schema 要 `array`，这类违例由契约层报告，不由解析器猜。

## 裁决导致的改动清单（状态）

| 目标 | 改动 | 状态 |
|---|---|---|
| JS 参考实现 | 空值改**真缺键**；`profile` 档位门控行内逗号切分；`emptyValue` 四态；`additionalProperties: false` 丢键走 `onDiagnostic` | ✅ |
| Python 实现 | 未声明键改为**保留**（D2）；空值改为**缺键**（D3） | ✅ 零分歧 |
| 语料（`examples/nobj/` → `cases/*.json`） | 三条探针转计分并改期望/标题；新增 core 用例钉 D2 三种位置（`12`/`13`/`14`）；新增 `full` 用例覆盖 `emptyValue` 三态与 `onDiagnostic`（`17`–`20`）；新增写侧 `kind: render`（`21`–`23`） | ✅ |
| 规范文档 | 写明 D2 位置限制、D3 三态、档位归属、写侧默认参数 | ✅ 本文件 + `README*.md` + `examples/nobj/README.md` |

## 落地时发现的实现级事实（不是新裁决，但会影响第三方实现与往返性质）

1. **写侧必须写 core 形状**：嵌套数组写 `- - a1`（不是 YAML 的阶梯式 `-
  - a1`）。为此给 `@isdk/ai-tool` 的 `textify` 加了两个**向后兼容**的开关：`nestedArrayStyle: 'stair' | 'inline'`（默认 `stair`，NObj 用 `inline`）、`TextifyRawText`（原样输出的预格式化片段，写 `x-sep` 单行列表时用，避免被引号规则包裹）。
2. **读侧的一处修正**：单个带标记的列表项仍是列表 —— `- - b1` 读成 `[["b1"]]`（原来塌成字符串 `"b1"`）。
3. **`x-sep` 与列表标记的既有优先级没动**：参考实现里 `x-sep` 优先于 `- ` 标记（有单测钉住）。所以写侧对声明了 `x-sep` 的数组**写成一行分隔符文本**（值里的分隔符按读侧约定用反斜杠转义），而不是写 `- ` 列表——写侧要产出读侧能读回的形状。
4. **`fillMissing`（写侧默认开）不会填充空容器**：`{}` 保持 `{}`，不会把 schema 里声明过的键凭空造出来。读侧永远不填（文本没提过的键不能造）。

往返性质的定义：**`parse(stringify(parse(text))) === parse(text)`**，对语料里每条可判的读用例成立，无例外清单（`test/nobj-roundtrip.test.ts`）。
