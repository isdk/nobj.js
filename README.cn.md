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

> **当前状态：本包是唯一在维护的实现。** 读侧（`NObjParseNext`）、微调层（`adjustNObjValue`）、写侧（`stringifyNObj`）都在这里；`@isdk/ai-tool-agent` 已改为依赖本包（`structured-text-format.ts` 从 `@isdk/nobj` 取 `NObjParseNext`），agent 里那 892 行副本已删除，原路径只留一行 re-export 兼容层。第二实现（`@isdk/nobj-conformance` 的 `py/nobj_core.py`）**只跟随裁决，不跟随 JS 代码**：它保持独立，改动必须引用某条裁决（D1–D9 或 ISSUES 条目），不能写"因为 JS 这么写"；那个包里的 `test/second-impl.test.ts` 保证它对 `core-0.1` 每条判定用例都过。
> 一致性：JS 参考实现与独立编写的 `nobj-py` 在**每条可判用例上一致——零分歧**。数字（用例数、档位分布、探针数、交叉集覆盖比例）在生成物 `conformance/REPORT.md` / `REPORT.json` 里：`pnpm run conformance:all` 重跑，`pnpm run conformance:stats` 看语料分布。待裁决问题在 `@isdk/nobj-conformance` 的 `OPEN-QUESTIONS.md`（判据在那一侧），未决项在本仓库 `conformance/ISSUES.md`——那份文件只留**未决**条目与已结索引：修好的缺陷不在账本里记账，证据进提交注释。
> 迁移计划：`packages/ai-tool-agent/nobj-extract-plan.cn.md`。**暂不发布 npm**（发包即公开，须在首次专利申请之后）。

## 一致性档位（profile）

- **`core-0.1`**：最小互操作子集。`Key: value` 行、按缩进的嵌套对象、`- ` 数组、`- -` 嵌套数组、标量转换（`string/integer/number/boolean/null`）、引号剥离、按缩进的多行字符串续行、CJK 键值。已裁决属于 core 的三条：**未声明键保留**（`additionalProperties` 缺省视为 `true`）、**键无值 = 不写入该键**（不是 `null`、不是 `""`）、**行内逗号不切分**。
- **`full`**（默认档，也是生产档）：`core-0.1` + Markdown 噪音、伪 JSON 噪音、**行内逗号数组**、隐式对象数组、显式 `additionalProperties`/`patternProperties`、丢键诊断、空值表达开关、严格推断、`oneOf/anyOf`、`x-sep`、**`skipDirectives`（`$source` 等契约字段属此档，不属 core）**。

实现必须声明档位；未覆盖档位的用例记 `skipped`，不算失败。

**语法跨档位一致，容错不跨档位**（`ISSUES` I-21 裁决）。什么算一个字段标签——多词标签（`Official language`）、
全角冒号（`首都：柏林`）、标签上的强调或引号（`**Capital**:`、`"Capital":`）、列表/标题前缀（`- Capital:`、`## Capital:`），
以及不能误判成键的散文（`14:30`、`http://…`、未声明时的 `Capital:Berlin`）——这些都是 core 语义，最小实现必须复现。
而清 Markdown 噪音、抽 ``` 围栏、修伪 JSON、把键名写法归一，都是 `full` 的特性，在 `core-0.1` 默认关掉，
让 core 的文本按字节原样回来。

### 容错开关

五个具体开关，没有预设包，也没有让你猜的组合层：

| 开关 | 取值 | `core-0.1` 默认 | `full` 默认 |
| --- | --- | --- | --- |
| `keyNames` | `literal` \| `normalized` | `literal` | `normalized` |
| `boundaries` | `declared-only` \| `any-field-line` | `declared-only` | `declared-only` |
| `fences` | `extract` \| `off` | `off` | `extract` |
| `emphasis` | `keep` \| `unwrap-lines` | `keep` | `unwrap-lines` |
| `pseudoJson` | `repair` \| `off` | `off` | `repair` |

`resolveOptions()` 在公开入口处**一次**把所有开关填满，递归里读的就是这个填满的对象（`resolveOptions` 幂等，
由 `test/nobj-defaults.test.ts` 钉住）。`normalized` 同时接受规范键与 schema 声明的显示名（`name`），
折叠大小写、`_`/`-`/空格与 camelCase；它**不展开缩写**——那等于瞎猜。
`emphasis: 'unwrap-lines'` 结构上就是保守的：只改写「整行被包裹」或「强调标签开头」两种，
所以 `about **68 million** people` 的内容保留。
`pseudoJson` 把像 JSON 的文本交给 `@isdk/json-repair`；交给它的参数由 `jsonRepairOptionsOf()` 生成，
只映射有精确对应的两个开关（`keyNames` → `keyMatching`，`boundaries` → `stringCaptureStrategy`）。
NObj 自己的参数对象**不再**直接传进去——两边名字不重叠，那样等于「全部用 json-repair 默认值」（`ISSUES` I-24）。
凡是依赖该库才成立的基准数字，旁边必须打印被钉住的版本号。

一个反斜杠在两条通道里只有同一个意思（裁决 D15）：它是**内容**；只有被一对外层引号包裹的值会解码严格 JSON
定义的转义（`\" \\ \/ \b \f \n \r \t \uXXXX`）。所以 `note: C:\Users` 保留反斜杠，`note: "a\nb"` 得到写者要的
换行，`note: "a\qb"` 保留没人定义的斜杠。伪 JSON 通道因此被交给 `escapes: 'json'`：`'json5'` 会删掉路径或正则
里的反斜杠，`'raw'` 则把 `"a\nb"` 退回两个字符——同一个转义就会因为文档差一个逗号而换个意思。唯一不是内容的
反斜杠，是**护住分隔符**那一个：`x-sep` 或隐式逗号切分完成后它就消失（`L: a\;b;c` → `['a;b','c']`）。

## API

三层，一套参数（`NObjOptions`），所以读写不会因为两套参数而漂移：

```ts
import { NObjParseNext, adjustNObjValue, stringifyNObj, pruneEmptyValues } from '@isdk/nobj'

const schema = {
  type: 'object',
  properties: { Name: { type: 'string' }, Tags: { type: 'array', items: { type: 'string' } } },
}

const value = await NObjParseNext('Name: 张三\nTags:\n  - a\n  - b', schema, { profile: 'full' })
// { Name: '张三', Tags: ['a', 'b'] }

stringifyNObj(value, schema) // 写回 NObj 文本（默认参数即 core-0.1 的形状，可覆盖）
adjustNObjValue(value, schema, { emptyValue: 'byType' }) // 底层：按参数微调 JSON 对象
pruneEmptyValues(value, { maxDepth: 3 }) // 数据裁剪 helper（喂给下一个 LLM 前用）
```

| 函数 | 方向 | 说明 |
| --- | --- | --- |
| `NObjParseNext(text, schema?, options?)` | 文本 → 值 | Schema 引导的递归下降解析 |
| `adjustNObjValue(value, schema?, options?)` | 值 → 值 | **底层**：`emptyValue`、契约字段（`skipDirectives`）在这里落地；读写两侧都走它 |
| `stringifyNObj(value, schema?, options?)` | 值 → 文本 | 薄封装 `textify`（`@isdk/ai-tool`）；默认 `objectPrefix:''`/`arrayPrefix:'-'`/`indent:2`/`inlineStyle:'never'`/`stringQuoting:'auto'` |
| `pruneEmptyValues(value, options?)` | 值 → 值 | helper：裁掉 `''`/`[]`/`{}`（可选 `null`/`0`/`false`），支持递归深度控制 |

`options` 关键字段：`profile`（`'core-0.1' | 'full'`，默认 `full`）、`emptyValue`（`drop | null | raw | byType`，默认 `drop`，core 档忽略）、`skipDirectives`（默认 `['$source']`）、`onDiagnostic`（`additionalProperties: false` 丢键时回调，core 档不发），加上上面五个容错开关。

语法与匹配的 helper 是公开的，因为第二个实现必须复现它们、外部工具也需要它们：`fieldLabelOfLine` / `lineLooksLikeField`（「这行算不算一个字段？」，`field-label.ts`）、`normalizeKeyName` / `keyPatternsOf` / `isKeyMatch`（「这个标签指哪个 schema 属性？」，`key-matching.ts`）、`removeMarkdown`（「文本清理」，`markdown.ts`）、`jsonRepairOptionsOf`。**一个问题一个文件**，`nobj-parse.ts` 只负责排序。

`options` 另有 `fillMissing`（默认 `false`；`stringifyNObj` 里默认 `true`：非 `drop` 模式下，值里缺失的**已声明**属性按其空值写出。读侧永不填充；空容器也不会被填充）。写侧默认形状是 core 的：嵌套数组写 `- - a1`，声明了 `x-sep` 的数组写成一行分隔符文本（值内的分隔符按读侧约定转义）。

**往返性质**：`parse(stringify(parse(text))) === parse(text)`，对一致性语料里每条可判的读用例成立——`core` 与 `full` 都算，schema 没声明任何属性的也算——无例外清单（`test/nobj-roundtrip.test.ts`；今天有多少条：`pnpm run conformance:stats`）。写侧基于 `textify`（`@isdk/ai-tool`），用到它的 `nestedArrayStyle` 与 `TextifyRawText`（两者默认行为不变）。

把 `schema` 传成 `undefined` 或 `{}` 就是「按文本自己猜」的宽松模式（`full` 档的推断是全有或全无，见 `@isdk/nobj-conformance` 的 `OPEN-QUESTIONS.md`）。

语义裁决全文：`@isdk/nobj-conformance` 的 `OPEN-QUESTIONS.md`。

## 一致性测试

```bash
pnpm install                 # 首次
pnpm run conformance         # 语料检查 → 参考实现(vitest) → Python 第二实现 → 分歧报告
pnpm run conformance:all     # 同上，但跳过语料生成检查（改完 src 后最快的一次全跑）
pnpm run conformance:stats   # 语料分布：条数、档位、类型、探针、CJK 定义、指纹
pnpm run conformance:validate # 语料本身健不健康（拼错的开关、不断言的用例）
```

- 规范级示例（人读 + 机器读）：`@isdk/nobj-conformance` 的 `examples/nobj/`
- 语料（用例文件；只有 `20-doc-examples.json` 是生成的，来自它自己的 `examples/nobj/`，用 `pnpm run examples:check` 校验）：`@isdk/nobj-conformance` 的 `cases/`
- 参考实现跑法：`conformance/conformance.test.ts`（在 vitest 下加载，绕开独立 tsx 加载的依赖链问题）
- 第二实现（独立编写、未读参考实现源码）：`@isdk/nobj-conformance` 的 `py/nobj_core.py`
- 报告（**唯一写一致性数字的地方**，生成物）：`conformance/REPORT.md`
- 语料分布与定义：`pnpm run conformance:stats`（`@isdk/nobj-conformance` 的 `src/stats.ts`）
- 实现说明（递归下降 + 锚点切片算法）：`guides/nobj-parse.cn.md`
- 裁决账本（判据包那侧）与未决账本（本仓库，附「已结 → 提交」索引）：`@isdk/nobj-conformance` 的 `OPEN-QUESTIONS.md`、`conformance/ISSUES.md`

## 基准测试（两个方向，都不靠 LLM 当裁判）

读侧和模型是两个问题，所以分开测，目录名直接写方向：

| 目录 | 问什么 | 怎么跑 |
| --- | --- | --- |
| `bench/model-read/` | 模型能不能**读**序列化结构（格式、嵌套深度、键名、问法、模型规模、语言） | `npx tsx bench/model-read/collect.mts …` → `analyze.mts`（Wilson CI + 配对 McNemar；改过评分器必须 `--rescore=1`） |
| `bench/model-write/` | 我们的读侧能不能恢复模型**写出来**的东西（围栏、伪 JSON、危险标量、值边界、续写约定） | `npx tsx bench/model-write/collect.mts …` 只录一次模型输出，之后 `report.mts` / `probes/reader-option-ablation.mts` 离线重评**同一批**行 |

两边都是无裁判评分（金 span，不投票），每行输出都写入自己的实验条件，并各自维护 bug 账本
（`bench/*/README.md`、`bench/model-read/RESULTS.md`）——已经有几个结论是被基准自身的 bug 造出来的。依赖 `@isdk/json-repair`
的数字旁边会打印依赖版本号：一次依赖修复推翻过一个结论（I-22）。有两协议条款直接从这些实验里得出：
**每字段一行**；实在需要续行时用**两空格缩进**（4 空格和 tab 会被小模型写成「无缩进」，续写信号直接消失）。

## 与论文的关系

A2 论文的三条主张放 `paper/README.md`：**C1** 结构化表达影响模型读得准不准，**C2** 对模型输出的格式约束能撤到哪一档、
代价是什么（`bench/tolerance/`），**C3** 键名要求能松到什么程度仍可解析（同一目录的键名合规 + 逐字/归一化双路召回）。
artifact 就是本包：论文里每个数字都必须由上面（或 `bench/*/README.md` 里）的命令产出。
一致性套件、`nobj-py`、往返性质是**工程侧保险，不是论文主张**——它们评的是实现，一次也没评模型。
