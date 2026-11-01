# @isdk/nobj

**NObj：把 JSON 值写成文本的表示法，以及读它、微调它、写它的引擎。**

**处理的对象**：本包读写的内容是 **JSON 值**。文本长这样：

```
Name: Alice
Age: 30
Tags:
  - coding
  - typescript
```

值可以是标量、数组、嵌套对象；多行字符串按缩进续行，数组用 `- `，嵌套数组用 `- -`。

**JSON Schema 是参数，不是内容**：它引导字段名与显示名（`name`）、类型转换、嵌套结构、容错范围、档位行为。schema 里声明过、文本里没出现的键，读侧不会凭空造出来。

本包**不做**：把 JSON Schema 文本化（schema 不是内容）；契约校验（`required` 缺失、类型违规都不报错——读侧只尽力解析，判定属于上层）。

许可：**Apache-2.0**（`LICENSE`）。每个源文件带 `SPDX-License-Identifier: Apache-2.0`。

> **当前状态：本包是唯一实现。** 读侧（`NObjParseNext`）、微调层（`adjustNObjValue`）、写侧（`stringifyNObj`）都在这里；`@isdk/ai-tool-agent` 已改为依赖本包（`structured-text-format.ts` 从 `@isdk/nobj` 取 `NObjParseNext`），agent 里那 892 行副本已删除，原路径只留一行 re-export 兼容层。
> 一致性：JS 参考实现 + 独立编写的 `nobj-py` 对整份语料**零分歧**（`conformance/REPORT.md`）。
> 迁移计划：`packages/ai-tool-agent/nobj-extract-plan.cn.md`。**暂不发布 npm**（发包即公开，须在首次专利申请之后）。

## 一致性档位（profile）

- **`core-0.1`**：最小互操作子集。`Key: value` 行、按缩进的嵌套对象、`- ` 数组、`- -` 嵌套数组、标量转换（`string/integer/number/boolean/null`）、引号剥离、按缩进的多行字符串续行、CJK 键值。已裁决属于 core 的三条：**未声明键保留**（`additionalProperties` 缺省视为 `true`）、**键无值 = 不写入该键**（不是 `null`、不是 `""`）、**行内逗号不切分**。
- **`full`**：`core-0.1` + Markdown 噪音、伪 JSON 噪音、**行内逗号数组**、隐式对象数组、显式 `additionalProperties`/`patternProperties`、丢键诊断、空值表达开关、严格推断、`oneOf/anyOf`、`x-sep`、**`skipDirectives`（`$source` 等契约字段属此档，不属 core）**。

实现必须声明档位；未覆盖档位的用例记 `skipped`，不算失败。

## API

三层，一套参数（`NObjOptions`），所以读写不会因为两套参数而漂移：

```ts
import { NObjParseNext, adjustNObjValue, stringifyNObj, pruneEmptyValues } from '@isdk/nobj'

const schema = { type: 'object', properties: { Name: { type: 'string' }, Tags: { type: 'array', items: { type: 'string' } } } }

const value = await NObjParseNext('Name: 张三\nTags:\n  - a\n  - b', schema, { profile: 'full' })
// { Name: '张三', Tags: ['a', 'b'] }

stringifyNObj(value, schema)          // 写回 NObj 文本（默认参数即 core-0.1 的形状，可覆盖）
adjustNObjValue(value, schema, { emptyValue: 'byType' })  // 底层：按参数微调 JSON 对象
pruneEmptyValues(value, { maxDepth: 3 })                  // 数据裁剪 helper（喂给下一个 LLM 前用）
```

| 函数 | 方向 | 说明 |
|---|---|---|
| `NObjParseNext(text, schema?, options?)` | 文本 → 值 | Schema 引导的递归下降解析 |
| `adjustNObjValue(value, schema?, options?)` | 值 → 值 | **底层**：`emptyValue`、契约字段（`skipDirectives`）在这里落地；读写两侧都走它 |
| `stringifyNObj(value, schema?, options?)` | 值 → 文本 | 薄封装 `textify`（`@isdk/ai-tool`）；默认 `objectPrefix:''`/`arrayPrefix:'-'`/`indent:2`/`inlineStyle:'never'`/`stringQuoting:'auto'` |
| `pruneEmptyValues(value, options?)` | 值 → 值 | helper：裁掉 `''`/`[]`/`{}`（可选 `null`/`0`/`false`），支持递归深度控制 |

`options` 关键字段：`profile`（`'core-0.1' | 'full'`，默认 `full`）、`emptyValue`（`drop | null | raw | byType`，默认 `drop`，core 档忽略）、`skipDirectives`（默认 `['$source']`）、`onDiagnostic`（`additionalProperties: false` 丢键时回调，core 档不发）。

`options` 另有 `fillMissing`（默认 `false`；`stringifyNObj` 里默认 `true`：非 `drop` 模式下，值里缺失的**已声明**属性按其空值写出。读侧永不填充；空容器也不会被填充）。写侧默认形状是 core 的：嵌套数组写 `- - a1`，声明了 `x-sep` 的数组写成一行分隔符文本（值内的分隔符按读侧约定转义）。

**往返性质**：`parse(stringify(parse(text))) === parse(text)`，对一致性语料里每条可判的读用例成立，无例外清单（`test/nobj-roundtrip.test.ts`）。写侧基于 `textify`（`@isdk/ai-tool`），用到它的 `nestedArrayStyle` 与 `TextifyRawText`（两者默认行为不变）。

把 `schema` 传成 `undefined` 或 `{}` 就是「按文本自己猜」的宽松模式（`full` 档的推断是全有或全无，见 `conformance/OPEN-QUESTIONS.md`）。

语义裁决全文：`conformance/OPEN-QUESTIONS.md`。

## 一致性测试

```bash
pnpm install                 # 首次
pnpm run conformance         # 语料检查 → 参考实现(vitest) → Python 第二实现 → 分歧报告
```

- 规范级示例（人读 + 机器读）：`examples/nobj/`
- 语料（生成物，勿手改）：`conformance/cases/`
- 参考实现跑法：`conformance/conformance.test.ts`（在 vitest 下加载，绕开独立 tsx 加载的依赖链问题）
- 第二实现（独立编写、未读参考实现源码）：`conformance/py/nobj_core.py`
- 报告：`conformance/REPORT.md`
- 实现说明（递归下降 + 锚点切片算法）：`guides/nobj-parse.cn.md`

## 与论文的关系

A2 论文（规范 + 参考实现 + 一致性测试 + 两个独立实现 + 往返性质）的写作材料放 `paper/`，artifact 就是本包：论文里每个数字都必须由上面的命令产出。
