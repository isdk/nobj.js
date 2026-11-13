<!-- SPDX-License-Identifier: Apache-2.0 -->

# 规范问题：已裁决（2026-11）

来源：`REPORT.md` 里的实现间分歧。**D1–D3** 来自首轮语料（40 条）；**D4–D8** 来自 2026-11-07 的语料扩展；**D9** 与三条原探针的裁决来自 2026-11-10 的语料扩展。两个实现（`nobj-ref` = JS 参考实现，`nobj-py` = 独立编写的 Python 实现）在 `core-0.1` 上全部通过**已裁决**的用例。用例数、判定数、未决探针数与分歧数都在 `REPORT.md` / `REPORT.json`（生成物）里，**本文不抄数字**：`pnpm conformance:report` 重跑即可核对。

**裁决之后：改 `examples/nobj/`（语料是生成物）与规范文档，再改实现。不得改语料迁就实现。**

## D4 — 布尔词表按档位门控；`core` 只认 `true` / `false`

实测事实：原实现的布尔词典是 `true|yes|y|on|ok` / `false|no|off`，**与档位无关**；而一个宣称支持 CJK 的 core 对 `是/否/启用` 反而**不转**。两条都不对（前者增加第三方实现负担且不可移植，后者与 core 自己的 CJK 主张矛盾）。裁决：

| 档位 | 真值词 | 假值词 |
|---|---|---|
| `core-0.1` | `true` | `false`（大小写无关，ASCII） |
| `full` | + `yes` `y` `on` `ok` + `是` `对` `有` `真` `开` `开启` `启用` | + `no` `n` `off` + `否` `不` `错` `无` `假` `关` `关闭` `禁用` |

- 词表在 `src/nobj-parse.ts` 里以导出常量声明一次：`CORE_TRUE_WORDS` / `CORE_FALSE_WORDS` / `FULL_EXTRA_TRUE_WORDS` / `FULL_EXTRA_FALSE_WORDS`（四表无交集，有单测钉住）。
- **原探针 `core-scalar-004`（`Flag: no`）由此裁决**：core 下得 `{"Flag":"no"}`，已转为计分项。
- 与 YAML 的分界（论文里的对照表）：`Flag: no` 在 `type: string` 下是 `"no"`（不是 `false`）；`N: 0644` 在 `type: integer` 下是 `644`（不是 YAML 1.1 的 420）；`S: null` 在 `type: string` 下是 `"null"`。声明类型永远赢过猜测。
- `full` 的 CJK 布尔词是愿景文档里「词典」机制的最小落地；**动词归一化词典仍未实现**，不要把愿景文档当成已实现。

## D5 — 无约束 schema：`undefined` ≡ `{}`，且推断只在 `full`（数字截至 2026-11-07，75a9bc7；当前值见 `conformance/REPORT.md`）

README 原本写「传 `undefined` 或 `{}` 就是『从文本推断』的宽松模式」，实测三条都不成立：`undefined` **完全不推断**（原样返回文本）；`{}` 会推对象但**不推数组**；`core-0.1` 下也照推不误（与「推断属 full」的档位表冲突）。裁决：

- `schema` 缺失 ≡ `schema = {}`（同一个形状，不是「把文本还给你」）。
- **推断是 `full` 的行为**。`core-0.1` 下无类型就无推断：块保留原文（`A: 1\nB: 2` → 字符串），未声明类型的属性保留原文（`N: 0644` → `"0644"`）。
- `full` 下推断是 **all-or-nothing 且有序**：每行都像 `Key: value` → 对象；否则每行都带列表标记 → 数组；否则整块是字符串。数组推断递归处理 `- -`。
- 语料钉住 6 条 core + 6 条 full（`rul-inf-*`），其中含伪 JSON 宽松模式 `{ "Name": "Alice" }` —— 这条同时修好了 I-3：宽松模式的往返现在有不动点。

## D6 — 解析器是全函数：转换失败交回原文，不抛错

`type: integer` 遇到 `三点`：JS 返回字符串，Python 原来 `raise ValueError`。裁决：**reader 永不抛错**，转换失败时交回（去引号后的）原文；类型违例由契约层报告（`core` 故意不带契约层）。Python 侧仅在「单一声明类型」时走这条，混合类型列表仍按声明顺序尝试。

这条与 D4 是同一个原则的两面：**reader 不做需要词典的猜测，也不做需要异常的控制流。**

## D7 — 键分隔符是 `:`（U+003A）或全角 `：`（U+FF1A），在 core

CJK 语料第一次跑出真实分歧：`备注：时间明天`（全角冒号）JS 认，Python 不认并**静默丢行**。裁决：两个都在 `core`（CJK 文本里 `：` 是常见写法，把它排除在外等于逼用户写 ASCII）；**值内部**的 `：` 是普通文本不是分隔符（`cjk-obj-004b` 钉住）。Python 侧修 `KEY_RE`。

## D8 — 重复键：后者胜出

`城市: 北京\n城市: 上海` → `{"城市":"上海"}`。两个实现本来一致，但规范没写，所以钉进语料（`cjk-obj-013`）。注意这是**读侧**行为；写侧不会产生重复键。

## 钉住但未升格为规范的两条（`full`）

| 用例 | 实测行为 | 状态 |
|---|---|---|
| `cjk-f-002` | `full` 的行内数组分隔符是 `,` `，` `、` 三种 | 钉住；规范文档要写成显式集合（D1 的延伸） |
| `cjk-f-010` | `好的，结果如下：\n姓名: 张三\n年龄: 30` → 两个字段都拿到，散文行被忽略 | 钉住；「散文污染」仍无一般规则，只有这一种形状被保证 |

## D9 — 列表标记只在数组上下文有意义；字符串续行字节原样

实测分歧（2026-11-10，加 `em-104`/`em-105` 时跑出）：`Note: a` 后跟 `  *   x`，JS 得 `"a\n*   x"`，
Python 得 `"a\nx"`（它把行首 `-`/`*` 当作全局语法先剥掉）。裁决：

- **列表标记是数组语法，只在数组上下文生效**：schema 声明 `array`（或该块本身就是数组块）时 `- item` 才是元素；
  在**字符串值的续行**上，`- ` / `* ` 是内容，必须**字节原样**保留（core 不清洗 markdown 噪音，D2 的值保真同源）。
- **行首缩进是结构，不是内容**：`  *   x` 的续行值是 `*   x`，不是 `  *   x`（"按缩进的续行"里缩进只用来定界）。
- 推论：`full` 的 `boundaries` 只管**未声明键形状行**；一条能绑定到**声明键**的行（无论带不带 bullet/强调）都结束上一个值。

Python 侧修：`Line` 区分 `content`（剥过标记，用于语法）与 `text`（原字节，用于续行），
`parse_scalar_block` 与标量续行改用 `text`。钉住用例：`em-104`（core，未声明 bullet 行 = 续行文本）、
`em-105`（core，`  *   x` → `a\n*   x`）、`em-102`/`em-103`（`full` 两种 `boundaries` 的对照）。

## 三条原探针的裁决（2026-11-10，全部转为判定用例）

| 原探针 | 裁决 | 用例 |
|---|---|---|
| `kn-probe-i12-017` | **是，钉"JSON 优先"**：`pseudoJson: 'repair'`（full 默认）下，首个非空字符是 `{` 的文本先走 JSON 通道；行解析是**兜底**，不是主读法。伪 JSON 是对模型输出的容错，不是对输入性质的断言 | `kn-i12-017`（JSON-first）+ `kn-i12-019`（`pseudoJson: 'off'` 时同一行什么都不绑定，开关必须有反向证据） |
| `kn-probe-skip-018` | **显式声明优先**：`skipDirectives` 只移除 schema **没有**声明的指令形状键；schema 声明了 `$source` 就是要它，契约层不得覆盖 schema。另：**skip ≠ drop** —— 未声明的 `$source` 被 skip 时不发 `dropped_key`（用户主动要求省略，再报一次是重复报告） | `kn-skip-018`（声明的 `$source` 正常入结果）+ `kn-skip-020`（未声明 → 无字段**且** `expectedDiagnostics: []`） |
| `em-011` | **声明键结束前值，前缀无关**：bullet/强调前缀不改变"这条行绑定一个声明键"的事实；`boundaries` 的两种取值只作用在**未声明**键形状行上（core 无此开关，行为等同 `declared-only`，见 D9） | `em-011`（full）+ `em-101`（core：同一结构，值里的 `**68 million**` 字节原样） |

三条都不是"改实现迁就语料"：`nobj-ref` 的实测值本来就等于裁决，改动只在 `nobj-py`（D9）。

## D1–D3（首轮）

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
  maxDepth, // 根容器为第 1 层；0 = 不裁剪；默认不限
  includeNull, // 默认 false：null 是"显式空"，语义上与"缺"不同
  includeZero, // 默认 false
  includeFalse, // 默认 false —— false 永远不是空
  whitespaceIsBlank, // 默认 true：'   ' 视为空串
  keep, // 永不裁剪的键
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

## 裁决导致的改动清单（状态）（数字截至 2026-11-07，75a9bc7；当前值见 `conformance/REPORT.md`）

| 目标 | 改动 | 状态 |
|---|---|---|
| JS 参考实现 | 空值改**真缺键**；`profile` 档位门控行内逗号切分；`emptyValue` 四态；`additionalProperties: false` 丢键走 `onDiagnostic` | ✅ |
| Python 实现 | 未声明键改为**保留**（D2）；空值改为**缺键**（D3） | ✅ 零分歧 |
| 语料（`examples/nobj/` → `cases/*.json`） | 三条探针转计分并改期望/标题；新增 core 用例钉 D2 三种位置（`12`/`13`/`14`）；新增 `full` 用例覆盖 `emptyValue` 三态与 `onDiagnostic`（`17`–`20`）；新增写侧 `kind: render`（`21`–`23`） | ✅ |
| 规范文档 | 写明 D2 位置限制、D3 三态、档位归属、写侧默认参数 | ✅ 本文件 + `README*.md` + `examples/nobj/README.md` |
| **D4–D8（2026-11-07）** | JS：布尔词表按档位门控、`undefined` ≡ `{}`、推断只在 full（对象→数组→字符串）、reader 全函数 | ✅ |
| | Python：布尔只认 `true/false`、`KEY_RE` 收全角 `：`（D7）、整数/浮点转换失败交回原文（D6）、缺 schema 当 `{}` | ✅ 零分歧 |
| | 语料：`30-cjk.json`（33 条，CJK 覆盖）、`40-profile-rulings.json`（15 条 D4/D5/D6）；`core-scalar-004` 探针转计分 | ✅ 88 条 / 0 探针 |

## 落地时发现的实现级事实（不是新裁决，但会影响第三方实现与往返性质）（数字截至 2026-11-10，9a6c9a0；当前值见 `conformance/REPORT.md`）

1. **写侧必须写 core 形状**：嵌套数组写 `- - a1`（不是 YAML 的阶梯式 `-

- a1`）。为此给 `@isdk/ai-tool`的`textify` 加了两个**向后兼容**的开关：`nestedArrayStyle: 'stair' | 'inline'`（默认 `stair`，NObj 用 `inline`）、`TextifyRawText`（原样输出的预格式化片段，写 `x-sep` 单行列表时用，避免被引号规则包裹）。

2. **读侧的一处修正**：单个带标记的列表项仍是列表 —— `- - b1` 读成 `[["b1"]]`（原来塌成字符串 `"b1"`）。
3. **`x-sep` 与列表标记的既有优先级没动**：参考实现里 `x-sep` 优先于 `- ` 标记（有单测钉住）。所以写侧对声明了 `x-sep` 的数组**写成一行分隔符文本**（值里的分隔符按读侧约定用反斜杠转义），而不是写 `- ` 列表——写侧要产出读侧能读回的形状。
4. **`fillMissing`（写侧默认开）不会填充空容器**：`{}` 保持 `{}`，不会把 schema 里声明过的键凭空造出来。读侧永远不填（文本没提过的键不能造）。

往返性质的定义：**`parse(stringify(parse(text))) === parse(text)`**，对语料里每条可判的读用例成立，无例外清单（`test/nobj-roundtrip.test.ts`，现 **85 条**，core 与 full alike，**含 8 条无约束 schema 的宽松模式用例**）。

## 未决：core-0.1 是否折声明键的大小写（截至 2026-11-13；见 `ISSUES.md` I-32）

`keyNames: 'literal'` 的实际边界比它的名字窄：`src/key-matching.ts` 的 `getObjectKeyRegex()` 无条件带
`i`，所以 `country` 在 core-0.1 上就绑定声明键 `Country`；`keyNames` 只决定**格式**折叠
（`official_language` / `officialLanguage` / `OFFICIAL-LANGUAGE`）。`nobj-py` 不做大小写折叠，
两边因此在 core 档相反——而现有语料此前 **0 条**用例覆盖这里。

已钉为探针 `kn-probe-i32-021`（不判分）。裁决需要选边：**改 spec 承认折叠属于 core**，还是
**core 严格逐字、把折叠留到 `normalized`**。这条属于会改变第二实现结果的裁决：先写裁决，再改实现，
两边实现都不许"照着另一边的行为"改（见 `conformance/README.md` 的第二实现契约）。
