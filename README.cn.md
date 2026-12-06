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

> **当前状态：本包是唯一在维护的实现。** 读侧（`NObjParseNext`）、微调层（`adjustNObjValue`）、写侧（`stringifyNObj`）都在这里；
> `@isdk/ai-tool-agent` 已改为依赖本包（`structured-text-format.ts` 从 `@isdk/nobj` 取 `NObjParseNext`），
> agent 里那 892 行副本已删除，原路径只留一行 re-export 兼容层。第二实现（`@isdk/nobj-paper` 的
> `criteria/py/nobj_core.py`）**只跟随裁决，不跟随 JS 代码**：它保持独立，改动必须引用某条裁决
> （`OPEN-QUESTIONS.md` 里的 `D<n>`，或本仓库 `ISSUES.md` 的条目），不能写「因为 JS 这么写」。
>
> **判据、测量与论文在另一个仓库：`@isdk/nobj-paper`。** 它按用户拿到的方式来量本包——把它当依赖，
> 从这些入口进去。它生成的 `results/REPORT.md` 是唯一写一致性数字的地方；本包不复述任何数字，
> 因为抄进正文的数字只会沉默地过期。
>
> 迁移计划：`packages/ai-tool-agent/nobj-extract-plan.cn.md`。**暂不发布 npm**（发包即公开，须在首次专利申请之后）。

## 一致性档位（profile）

- **`core-0.1`**：最小互操作子集。`Key: value` 行、按缩进的嵌套对象、`- ` 数组、`- -` 嵌套数组、标量转换（`string/integer/number/boolean/null`）、引号剥离、按缩进的多行字符串续行、CJK 键值。已裁决属于 core 的三条：**未声明键保留**（`additionalProperties` 缺省视为 `true`）、**键无值 = 不写入该键**（不是 `null`、不是 `""`）、**行内逗号不切分**。
- **`full`**（默认档，也是生产档）：`core-0.1` + Markdown 噪音、伪 JSON 噪音、**行内逗号数组**、隐式对象数组、显式 `additionalProperties`/`patternProperties`、丢键诊断、空值表达开关、严格推断、`oneOf/anyOf`、`x-sep`、**`skipDirectives`（`$source` 等契约字段属此档，不属 core）**。

实现必须声明档位；未覆盖档位的用例记 `skipped`，不算失败。

**语法跨档位一致，容错不跨档位**（判据账本 `criteria/OPEN-QUESTIONS.md` 的裁决 D11）。什么算一个字段标签——多词标签（`Official language`）、
全角冒号（`首都：柏林`）、标签上的强调或引号（`**Capital**:`、`"Capital":`）、列表/标题前缀（`- Capital:`、`## Capital:`），
以及不能误判成键的散文（`14:30`、`http://…`、未声明时的 `Capital:Berlin`）——这些都是 core 语义，最小实现必须复现。
而清 Markdown 噪音、抽 ``` 围栏、修伪 JSON、把键名写法归一，都是 `full` 的特性，在 `core-0.1` 默认关掉，
让 core 的文本按字节原样回来。

### 容错开关

八个具体开关，没有预设包，也没有让你猜的组合层：

| 开关 | 取值 | `core-0.1` 默认 | `full` 默认 |
| --- | --- | --- | --- |
| `keyNames` | `false` \| `true` \| `'case'`/`'separators'`/`'displayName'` 的任意集合 | `['displayName']` | 全部形式 |
| `boundaries` | `declared-only` \| `any-field-line` | `any-field-line` | `any-field-line` |
| `fences` | `extract` \| `off` | `off` | `extract` |
| `emphasis` | `keep` \| `unwrap-lines` | `keep` | `unwrap-lines` |
| `pseudoJson` | `repair` \| `off` | `off` | `repair` |
| `locate` | `true` \| `false` | `false` | `true` |
| `markers` | `skip` \| `keep` | `keep` | `skip` |
| `correctKeyIndent` | `true` \| `false` | `false`（没有这个开关） | `false` |

`resolveOptions()` 在公开入口处**一次**把所有开关填满，递归里读的就是这个填满的对象（`resolveOptions` 幂等，
由 `test/nobj-defaults.test.ts` 钉住）。
`boundaries` 是八个开关里唯一的**语法而非容错**：值在下一个「同缩进的键形行」处结束，不管那个键有没有被声明，
两个档位同一条规则（裁决 D17）；`declared-only` 只在 `full` 上作为兼容档留着。
`keyNames` 是一组**拼写形式**，不是两档模式（裁决 D18）：`case` 忽略大小写（`COUNTRY` ≡ `Country`）；
`separators` 忽略词与词之间**写出来的**边界（`official_language` ≡ `official-language` ≡ `official language`，
字符集是导出的常量 `KEY_SEPARATORS`：空格、`\t`、`_`、`-`、`–`、`—`；`.` 是内容）；`displayName` 让属性声明的
`name` 成为该字段的一种拼写，**读写对称**——reader 认它，writer 也写它，所以 `Capital city: Berlin` 在任何档位
都能往返成 `{capital:"Berlin"}`。别名开着时规范名照样有效；任何形式都**不展开缩写**——那等于瞎猜。
camelCase 是两条轴的交点：它把边界写成大小写变化，所以 `officialLanguage` ≡ `official_language` 需要
`case` 与 `separators` **同时**开。档位只是这些形式上的默认：core-0.1 对拼写逐字，但仍认 schema 写出来的名字；
`false` 是空集——只有规范名，逐字。
边界的**个数**也属于这条形式（裁决 D19），而且形式一路管到行语法：`separators` 开着时
`Official  language: Italian` 就是字段行（它断开上一个值，并自成一个键，名字按写出来的样子）；关着时标签
恰好一个空格，同样的字节就是续行文本——语料两侧各钉一条：买形式的 `kn-form-run-028`/`029`，没买的
`fl-017`/`fl-018`。NBSP、全角空格、换行都不是边界：`KEY_SEPARATORS` 是闭集，不是 `\s`。
`emphasis: 'unwrap-lines'` 结构上就是保守的：只改写「整行被包裹」或「强调标签开头」两种，
所以 `about **68 million** people` 的内容保留。
`pseudoJson` 把像 JSON 的文本交给 `@isdk/json-repair`；交给它的参数由 `jsonRepairOptionsOf()` 生成，
只映射有精确对应的开关（`keyNames` → `keyMatching`，交过去的是显式的 `{ forms, separators, aliases }`；
`boundaries` → `stringCaptureStrategy`；`locate` → `locate`）。
NObj 自己的参数对象**不再**直接传进去——两边名字不重叠，那样等于「全部用 json-repair 默认值」（裁决 D14）。
交形式集与本包的分隔符字符集、而不是交 `keyMatching: true`，才是两个通道读同一份文档结果一致的前提。
凡是依赖该库才成立的基准数字，旁边必须打印被钉住的版本号。
`locate: true` 让这一层在文本里**找出** JSON，而不是把整段文本当一个 JSON 文档：`---\n{capital: Berlin}\n...`、
`{"capital":"Berlin"}\nHope this helps` 读成「文档 + 包装」，被丢掉的包装会上报（`onDiagnostic`，code `json_text_dropped`）。
因契约不许未声明键而丢掉的成员不是包装文本：它按 `dropped_key { key, line }` 上报，与行通道同一条记录。
它同时放宽入口闸门：去掉首尾杂乱行之后文档体是括号包裹的，就进这一层。只是**提到**括号的行文本
（`note: see {foo}`）仍走行通道；`fences: 'off'` 下围栏标记仍是文本——定位不得推翻调用者关掉的开关。
模型**写到一半断掉**的写法也走这一层（裁决 D28）：正文开头开了括号、到文本末尾都没闭上，那就是被
max tokens 切开的文档。这条判断只由**引号感知的括号平衡**定（用的就是依赖那个扫描器），不按行形状——
所以 `[1] First item\n[2] Second item`、`[Note]: see below`、`Tags: [a, b` 留在行通道（它们的括号是闭合的，
或者开在一行的值里）。`{ A: x, B:` 读回 `{ A: 'x' }`：切断造出的那个成员在**任何 `emptyValue` 模式下都不补形**
（模型没写下过一个空成员），并且切断要上报（`onDiagnostic`，code `output_truncated`：切在哪一行、切断造出了
哪几个成员、依赖丢掉的尾巴文本）。围栏没闭上是同一件事：围栏那一档只有**读出了值**才终结本次读取。

`markers: 'skip'`（裁决 D16）在解析前**一次**定性每一行：字段行、列表项、文档家具、还是续行文本。
家具指整行的 `---` / `***` / `___` / `- - -`、YAML 文档结束 `...`，或「水平线 + 格式名」（`--- yaml`）。
家具行被跳过并上报（`onDiagnostic`，code `noise_skipped`）——它**不是**块边界，后面的行仍属于文档
（当块边界用就把后面的文本删了，那正是 D2 值保真禁止的）。`--- yaml` 只在「tag 属于封闭名单」且「下一行的
label 是 schema 声明键」时才算家具：`--- 以下是正文`、`--- python`、后面接散文的 `--- yaml` 都是内容。
`core-0.1` 不做这层分类，字节原样——独立第二实现本来就是这个行为。实测（录制的模型输出）：`markers`
对召回中性（两个模型都是 0），它换来的是值保真与可被最小实现复现的规范，不是召回。

`correctKeyIndent`（裁决 D20）管的是「schema 声明过的键，写在不是本层缩进的位置上」。它底下那条规则**没有开关**：
缩进单位是**一个字符**（tab 记 1），一层的缩进就是它第一个键位行的缩进，值在**同缩进**的下一个键形行处结束（裁决 D17）——
所以差一格的兄弟行是上一个值的续行文本，而标量值会把这段字节扔掉，字段静默消失。开关打开时这一行被改回它声明的那个字段，
两种情况除外：宿主被声明成 `object`/`array`（那下面更深的行是嵌套），或者同一个键也出现在本层缩进上（文本已经给了它位置）。
两个档位默认都关，`core-0.1` 根本没有这个开关；改没改都要上报（`onDiagnostic`，code `indent_mismatch`，带 `fixed` 与原因），
参差的列表**项**只报不改——它背后没有声明名可当护栏。它**不**映射到 `@isdk/json-repair`：那条通道不从缩进读结构
（裁决 D14 要的是「映射或说明」，这句就是说明）。

一个反斜杠在两条通道里只有同一个意思（裁决 D15）：它是**内容**；只有被一对外层引号包裹的值会解码严格 JSON
定义的转义（`\" \\ \/ \b \f \n \r \t \uXXXX`）。所以 `note: C:\Users` 保留反斜杠，`note: "a\nb"` 得到写者要的
换行，`note: "a\qb"` 保留没人定义的斜杠。伪 JSON 通道因此被交给 `escapes: 'json'`：`'json5'` 会删掉路径或正则
里的反斜杠，`'raw'` 则把 `"a\nb"` 退回两个字符——同一个转义就会因为文档差一个逗号而换个意思。唯一不是内容的
反斜杠，是**护住分隔符**那一个：`x-sep` 或隐式逗号切分完成后它就消失（`L: a\;b;c` → `['a;b','c']`）。

声明为 `integer`/`number` 的字段读的是值**开头那个数**（裁决 D21）：`Count: 42 apples` → `42`，
`N: 3.5 kg` → `3.5`，多行值 `1\nB: 2` → `1`。这是转换**成功**，不是转换失败——D6 说的失败是“该是数的地方
根本不是数”（`N: 三点` 原文保留）。转换是要付代价的，所以代价要说（`onDiagnostic`，code `number_truncated`，
带原值、返回的数、被丢掉的文本）。走进它的一条路是裁决 D20：写在非本层缩进上的字段成了上一个值的续行，
于是 `type: integer` 下被丢掉的文本是一个键加它的值——两份报告会指同一行，合起来就说清了字段去哪了。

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

`options` 关键字段：`profile`（`'core-0.1' | 'full'`，默认 `full`）、`emptyValue`（`drop | null | raw | byType`，默认 `drop`，core 档忽略）、`skipDirectives`（默认 `['$source']`）、`onDiagnostic`（丢未声明键时回调——两条通道同一名目——以及伪 JSON 通道丢掉包装文本时；core 档不发），加上上面六个容错开关。

语法与匹配的 helper 是公开的，因为第二个实现必须复现它们、外部工具也需要它们：`fieldLabelOfLine` / `lineLooksLikeField`（「这行算不算一个字段？」，`field-label.ts`）、`normalizeKeyName` / `keyPatternsOf` / `isKeyMatch`（「这个标签指哪个 schema 属性？」，`key-matching.ts`）、`removeMarkdown`（「文本清理」，`markdown.ts`）、`jsonRepairOptionsOf`。**一个问题一个文件**，`nobj-parse.ts` 只负责排序。

`options` 另有 `fillMissing`（默认 `false`；`stringifyNObj` 里默认 `true`：非 `drop` 模式下，值里缺失的**已声明**属性按其空值写出。读侧永不填充；空容器也不会被填充）。写侧默认形状是 core 的：嵌套数组写 `- - a1`，声明了 `x-sep` 的数组写成一行分隔符文本（值内的分隔符按读侧约定转义）。

**往返性质**：`parse(stringify(parse(text))) === parse(text)`，对一致性语料里每条可判的读用例成立——
`core` 与 `full` 都算，schema 没声明任何属性的也算——无例外清单。断言写在语料所在的那一侧：
`@isdk/nobj-paper` 的 `runner/roundtrip.test.ts`；今天有多少条可判用例，用
`pnpm --filter @isdk/nobj-paper stats` 看。写侧基于 `textify`（`@isdk/ai-tool`），用到它的
`nestedArrayStyle` 与 `TextifyRawText`（两者默认行为不变）。

把 `schema` 传成 `undefined` 或 `{}` 就是「按文本自己猜」的宽松模式（`full` 档的推断是全有或全无，见 `@isdk/nobj-paper` 的 `criteria/OPEN-QUESTIONS.md`）。

语义裁决全文：`@isdk/nobj-paper` 的 `criteria/OPEN-QUESTIONS.md`。

## 开发

```bash
pnpm install
pnpm run test        # 单元测试 + 行为测试：离线，不调模型，不联网
pnpm run typecheck
pnpm run build       # dist/（tsup）+ docs/（typedoc markdown）
pnpm run verify      # 排版 + 类型检查 + 测试 + 构建，一条命令
```

## 证据在哪一侧

证据仓 `@isdk/nobj-paper` 在本包旁边（同一个 workspace），判据是它里面的一个目录 `criteria/`。拆开放不是为了整洁：
用 `@isdk/nobj` 的人不需要一套一致性语料，而论文里的数字不能待在一次库改动就能改掉的地方。证据仓把**本包**当依赖跑，
所以它量的就是发出去的那份。**发包的只有本包**：判据不发包（它们是证据，不是产品），第三方要把自己的实现并进同一张
分歧表，靠的是信封格式与跨语言指纹算法，不是 `npm install`。

```bash
pnpm --filter @isdk/nobj-paper verify          # 判据自测 + 各种闸门 + 一致性全链 + 类型检查
pnpm --filter @isdk/nobj-paper conformance     # 语料检查 → 本包 → nobj-py → 分歧报告
pnpm --filter @isdk/nobj-paper validate        # 语料本身健不健康（拼错的开关、不断言的用例）
pnpm --filter @isdk/nobj-paper stats           # 语料分布：档位、类型、探针、指纹
```

| 东西 | 在哪 |
| --- | --- |
| 判据：语料、档位阶梯、裁决、规范示例 | `@isdk/nobj-paper` 的 `criteria/`（不发包） |
| 第二实现（独立编写、未读参考实现源码） | `@isdk/nobj-paper` 的 `criteria/py/nobj_core.py` |
| 分歧报告（**唯一写一致性数字的地方**，生成物） | `@isdk/nobj-paper` 的 `results/REPORT.md` |
| 语料上的往返性质 | `@isdk/nobj-paper` 的 `runner/roundtrip.test.ts` |
| 模型测量（读侧、写侧、宽容度阶梯） | `@isdk/nobj-paper` 的 `bench/` |
| 手稿、生成表、主张闸门 | `@isdk/nobj-paper` 的 `paper/` |
| 判据侧的裁决账本 | `@isdk/nobj-paper` 的 `criteria/OPEN-QUESTIONS.md` |
| 本仓库的未决缺陷（已结的不记在这里——记录在 `git log` 里） | `ISSUES.md` |
| 实现说明（递归下降 + 锚点切片算法） | `guides/nobj-parse.cn.md` |

有两条协议条款直接从那些测量里得出（也是写侧行为成这样的原因）：**每字段一行**；实在需要续行时用
**两空格缩进**——更深的缩进和 tab 会被小模型写成「无缩进」，嵌套信号直接消失。

## 与论文的关系

论文的主张和每条主张依赖的表都在 `@isdk/nobj-paper` 的 `paper/README.md` 里：结构化表达改变了模型读到的
准确度多少、不再要求模型输出格式要付多少代价、键名要求能松到什么程度仍可解析。论文里每个数字都由那个仓库里的
命令产出，并钉着采数时的 commit。

一致性套件、`nobj-py`、往返性质是**工程侧保险，不是论文主张**——它们评的是实现，一次也没评模型。
