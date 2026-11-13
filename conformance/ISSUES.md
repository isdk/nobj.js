<!-- SPDX-License-Identifier: Apache-2.0 -->

# 待裁决 issue（2026-11-07 实测记录，供 review）

**状态（同日处理）**：I-1/I-2/I-3/I-5 已修并裁决（见 `OPEN-QUESTIONS.md` 的 D4–D8）；I-4 是决定，不是 bug；I-6 是新发现的小工具问题。下面保留原始记录，因为论文需要「发现 → 裁决 → 回归」的时间线。

处理后的实测（同一矩阵，`profile` 显式传递）：

| 输入 | schema | profile | 改前 | 改后 |
|---|---|---|---|---|
| `Flag: no` | `type: boolean` | `full` | `false` | `false` |
| `Flag: no` | `type: boolean` | `core-0.1` | `false` | `{"Flag":"no"}`（D4） |
| `Flag: 启用` | `type: boolean` | `full` | `"启用"` | `true`（D4） |
| `N: 0644` | 未声明类型 | `core-0.1` | `644` | `"0644"`（D5） |
| `N: 0644` | 未声明类型 | `full` | `644` | `644` |
| `A: 1\nB: 2` | `undefined` | `full` | `"A: 1\nB: 2"` | `{"A":1,"B":2}`（D5） |
| `- a\n- b` | `{}` | `full` | `"- a\n- b"` | `["a","b"]`（D5） |
| `A: 1\nB: 2` | `{}` | `core-0.1` | `{"A":1,"B":2}` | `"A: 1\nB: 2"`（D5） |

复现方法：临时写一个 `test/*.probe.test.ts` 调 `NObjParseNext`/`stringifyNObj`，跑 `npx vitest run <该文件>`（`tsx` 加载不了重依赖链，见 `README.md` 的 B1）。

## I-1 ✅已裁决（D4） `core-0.1` 的布尔词典只有英文 —— 与「CJK 键与值」主张冲突

`src/nobj-parse.ts:592-601`：真值词典 `true|yes|y|on|ok`，假值词典 `false|no|off`。实测：

| 输入 | schema | 结果 |
|---|---|---|
| `Flag: no` | `type: boolean` | `{"Flag":false}` |
| `Flag: no` | `type: string` | `{"Flag":"no"}` ← **schema 引导生效，不跟 YAML 一样乱转** |
| `Answer: 是` / `Answer: 否` / `Answer: 启用` | `type: boolean` | **原样字符串** `"是"` / `"否"` / `"启用"` |

后果：一个宣称支持 CJK 的 core，对中文模型最常见的布尔写法（`是/否/启用/禁用/有/无`）产出**类型违例**，由契约层报错。这正是愿景文档（`natural-language-object.cn.md`）里「动词归一化词典」要解决的东西，但它**不在 core 里**。

未决探针 `core-scalar-004`（`Flag: no` → 两个实现都给 `false`，是否写进 core）与此同源。

建议裁决方向（三选一，review 时定）：

1. `core` 保持英文词典，**把 CJK 布尔词明确划到 `full`**（规范里写明，语料钉住）；
2. `core` 加 CJK 布尔词（对第三方实现负担小，但要定义词表与语言判定）；
3. `core` 取消一切"猜测式"布尔词典，只认 `true/false`，其余交契约层报违例（最保守，也最可移植）。

## I-2 ✅已裁决（D5） 「无 schema 的推断模式」文档、实现、语料三者不一致（数字截至 2026-11-07，75a9bc7；当前值见 `conformance/REPORT.md`）

README 写：「Passing `undefined` or `{}` as `schema` is the "infer it from the text" loose mode」。实测（`profile: 'full'`）：

| 输入 | `schema` | 结果 |
|---|---|---|
| `A: 1\nB: 2` | `{}` | `{"A":1,"B":2}` ✅ 推断为对象 |
| `A: 1\nB: 2` | `{type:'object'}` | `{"A":1,"B":2}` ✅ |
| `A: 1\nB: 2` | **`undefined`** | `"A: 1\nB: 2"` ❌ **完全不推断**，返回原文字符串 |
| `- a\n- b` | `{}` | `"- a\n- b"` ❌ **数组不推断**（对象推、数组不推，行为不对称） |
| `- a\n- b` | `{type:'array'}` | `["a","b"]` ✅ |

并且：`conformance/cases/*.json` 里 **40 条用例全部带 `schema`**（`grep -c '"schema"'` = 17 + 23）——**无 schema 模式在一致性语料里是零覆盖**。这条模式还是 `examples/nobj/02-infer-object.md`、`03-infer-fallback.md` 的主题，说明它重要，但语料没钉住。

要做：规范里写清「哪些 schema 形状触发推断」（`undefined` / `{}` / `{type:'object'}` / `{type:'array'}` 各是什么行为，是否对称），再补语料。

## I-3 ✅已修（D5 顺带） 无 schema 模式下往返性质**被破坏**（论文措辞必须限定）（数字截至 2026-11-07，75a9bc7；当前值见 `conformance/REPORT.md`）

```
{ "Name": "Alice" }  --parse(no schema)-->  {"Name":"Alice"}
                     --stringify(no schema)--> "Name: Alice"
                     --parse(no schema)-->  "Name: Alice"     ← 与第一跳不相等，BROKEN
```

`test/nobj-roundtrip.test.ts` 断言的是语料里的可判用例，而语料全带 schema，所以「**无例外清单**」这句话的真实范围是 **schema-guided 用例**。论文与 README 都必须限定措辞，否则会被这条反例直接打穿。

**处理后的状态**：`undefined` ≡ `{}` 修好后，宽松模式重新获得不动点；语料里现含 8 条无约束 schema 的读用例，往返测试从 36 条变 **85 条**（`npx vitest run test/nobj-roundtrip.test.ts`）。措辞仍要写明覆盖范围：「语料里每条可判的读用例（85 条，含宽松模式）」。

## I-4 第二实现（Python）的处置：冻结，不维护

决定：**不长期维护 `conformance/py/nobj_core.py`**。它作为论文 artifact 的证据存在，按 commit 冻结；论文里写明"按 `<commit>` 固定，不再跟进规范变更"。

理由与代价要说清（论文里必须写）：

- **不主张语言无关性**，只主张**实现独立性**，且独立性是程序性的（作者同一个人，纪律是"未读参考实现源码、不复制正则与切片算法"）；
- 补一个便宜的独立性证据：对两份代码跑重复代码检测（`jscpd` 之类）并把结果写进 `REPORT.md`；
- 若要 TS 侧第二实现，正确做法是**零依赖的 `nobj-core`**（不得 import `@isdk/ai-tool` / `@isdk/json-repair`）——这顺带解掉 B1（核心解析器目前无法独立构建/测试/发布）。

## I-5 ✅已补 CJK 语料的 CJK 覆盖太薄（数字截至 2026-11-07，75a9bc7；当前值见 `conformance/REPORT.md`）

40 条里含 CJK 的只有 2 条，而 core 的宣称里明确写着「CJK keys and values」。要么补到 ≥30 条，要么把该宣称降级。

**处理后的状态**：`30-cjk.json` 新增 33 条（core 23 / full 10），语料中 CJK 相关用例 **2 → 38**；扩展过程本身跑出两条真规范空缺（D7 全角冒号、D8 重复键）。

## I-6 （新）`report.ts` 的计数器口径重叠

`REPORT.md` 表里 `ungraded` 把「因档位被 skip 的用例」也算了一遍：`nobj-py` 行显示 `52 pass / 0 fail / 36 ungraded / 36 skipped`，四个数相加 ≠ 88。不是数据错，是列名误导 —— 论文里引这张表之前要么修 `report.ts`（skip 与 ungraded 互斥计数），要么在表脚注写清口径。

---

## I-6（2026-11-07 实测）`@isdk/json-repair` 在评分面里的实际占比

复现：在 `src/nobj-parse.ts` 的两处 fastpath（含 ` ``` ` 围栏且语言为 json；或 `isJsonObjectStr(text.trim())`）上加 `process.env.NOBJ_NO_JSON_FASTPATH === '1'` 门控，然后跑一遍语料的 parse 用例，逐条比对开/关结果。

| 指标 | 数 |
|---|---|
| 计分的 parse 用例 | 85 |
| 开 fastpath 通过 | 72 |
| 关 fastpath 通过 | 70 |
| 文本命中 fastpath 的用例 | 2 |
| 结果被 fastpath 改变的用例 | 2 |

两条都在 **`full` 档**：

- `cjk-004` [full] `{"姓名": "张三"}` → 开：`{"姓名":"张三"}`（对）；关：`{"{\"姓名\"":"张三"}`（垃圾）
- `rul-inf-full-006` [full] `{ "Name": "Alice" }` → 开：`{"Name":"Alice"}`；关：`"Name\": \"Alice"`

**结论（取舍准则，不是洁癖）**：要划线的不是"依不依赖库"，而是**「哪些可观察行为必须能被第三方只凭文档复现」**——即评分面。`json-repair` 的行为已经是 NObj 可观察行为的一部分（fastpath 会**绕过** NObj 语法），所以它必须被 (1) 钉版本，(2) 明确写进它所属的档位（**现在恰好落在 `full`，core 不受影响**——这条要升格成明文规范，并用一条 core 用例反向钉住：core 档下伪 JSON **不得**被当 JSON 解析），(3) 每次升级库跑一遍语料。
"零依赖"只在两件事上值得付代价：B1（核心解析器能否独立构建/测试/发布），以及 core 档的可实现性主张。**论文里的"独立实现"措辞可以让步**（写明"一个参考实现 + 一个冻结的重实现，独立性是程序性的"），架构不该为措辞买单。

## I-7（2026-11-08 实测，来自写侧基准）无 schema 推断拒绝**多词键** —— **裁决：不是缺陷**

**负责人裁决（2026-11-08）**：真实生产工程里不存在"无 schema"的场合；没有 schema 就没有结构化结果，
那本来就是文本。所以"无 schema + 多词键 → 返回文本"是**正确语义**，不是 bug。实验分析阶段可以随便测无 schema，
但**不能把它当作部署路径来批评实现**。

实测边界（当时的复现脚本 `dbg4.ts` 已删除；下表摘录保留，行为现由 `test/nobj-parse.fieldlabel.test.ts` 固定）：

| 输入 | 无 schema | **有 schema（声明该显示名）** |
|---|---|---|
| `Official language: Italian\nCapital: Berlin` | 返回原始字符串 | `{"Official language":"Italian","Capital":"Berlin"}` |
| `official_language: Italian`（schema 声明的是 `Official language`） | 字符串 | 只拿到 `Capital`（不会把 snake 猜成显示名） |

写侧基准里 `nobj_schema` 行因此从 **0.0 → 100.0**（freeform/plain，128 字段）。
需要跟进的**不是**"让无 schema 也能读多词键"，而是两件事：
(1) 规范里把"显示名键需要 schema 声明"写明确（现在文档只说显示名合法，没写它依赖 schema）；
(2) 是否提供**键名归一化**（`official_language` ↔ `Official language`）作为可选便利，属于规范决策，不是缺陷。

原报告（保留作为实验观察）：

`NObjParseNext(text, {}, {profile:'full'})`：

| 输入 | 结果 |
|---|---|
| `country: France\ncapital: Berlin` | `{country:'France',capital:'Berlin'}` |
| `Country: France\nOfficial language: Italian` | **返回原始字符串**（推断不出任何键） |

规范里显示名键（display key，含空格）是合法特性，但**只有在 schema 声明它时**才可用；
无 schema 的宽容读取直接放弃。写侧基准里模型的自然输出**几乎总是**多词键
（`Official language`、`Number of colours on the flag`），于是 NObj reader 在最常见形态上 **0 字段**，
而最naïve的逐行 `key: value` 正则能恢复 75–100%。

**这条是"宽容 reader"主张的直接障碍**：要么 `full` 档允许推断接受"字母数字空格"的键（需歧义防护，
例如值里含 `: ` 时不猜），要么明确规范成"无 schema 时只接受单 token 键"——两者都行，但不能像现在这样
文档与实现不一致。待补语料用例：多词键 + 无 schema、多词键 + schema。

## I-8（同上）`---` 文档起始行使无 schema 推断放弃

`---\ncapital: Berlin` → 返回字符串。模型模仿 YAML 输出时经常带 `---`。
需要裁决：`---`/`...` 在 NObj 里是噪声（跳过）还是语法（文档分隔）。倾向 `full` 档跳过、core 档保持原样。

## I-9（同上）`core-0.1` + 空 schema **永不推断对象**

| 输入 | full | core-0.1 |
|---|---|---|
| `country: France` | 对象 | **字符串** |
| `- country: France` | 对象 | 字符串 |
| `capital： Berlin`（全角冒号） | 对象 | 字符串 |

即**宽容读取（推断）是 `full` 专属能力**。这可能正是设计意图，但目前没有明文规范，也没有语料用例钉住；
写侧基准里 `nobj_core` 整列为 0 就是后果。建议：把"无 schema 时的推断属于 full 档"写进规范，
并用 core 档反向用例固定（core 下必须返回标量/字符串）。

（附带确认的**能力**：全角冒号 `：` 在 `full` 下可用，这是 JSON/YAML reader 都做不到的容忍，值得作为论文里的正面例子。）

## I-10（2026-11-08 实测）声明了 `name` 之后，**canonical 键反而不再被接受**

机制（`src/nobj-parse.ts:205-228`）：`displayNameToKey[propSchema.name || key] = key`，匹配只按 display name 做。

当时的复现脚本 `dbg8.ts` 已删除，行为现由 `test/nobj-parse.keyname.test.ts` / `test/nobj-parse.fieldlabel.test.ts` 固定（schema: `official_language{name:'Official language'}`）：

| 模型写的键 | 结果 |
|---|---|
| `Official language:` | ✓ `official_language` |
| `official language:`（大小写不同） | ✓（匹配不区分大小写） |
| `Official  language:`（两个空格） | ✗ |
| **`official_language:`（canonical 本身）** | **✗ 拿不到** |
| `officialLanguage:` | ✗ |

`stringifyNObj` 则**输出 display name**（`Official language: Italian`），所以 round-trip 是自洽的；
问题只在**读侧**：display name 是**替换**而不是**别名**。

**负责人裁决（2026-11-08）**：键名**应该归一化**；canonical 应当是 `official_language`，
`Official language` 是**模型输出形态**。→ 读侧应同时接受 canonical 与 display name（别名集），
而不是二选一。**不能预设模型的写法**：`officialLanguage`、`official  language`（任意空格/制表）都必须能解析。

**已实现（2026-11-08）**：`normalizeKeyName` + `keyPatternsOf` + `propertyKeyInfos`（`src/nobj-parse.ts`）。
归一化 = 去 emphasis/引号 → camelCase 拆分 → `_ - 空格 制表` 折叠成单空格 → 大小写折叠；
每个声明属性生成"canonical 模式 + display 模式"，token 之间允许 `[\s_\-]*`。
反转了 `test/nobj-parse.name.test.ts` 里的 "Strict Replacement" 语义（旧测试写死了错误行为）。
新增 `test/nobj-parse.keyname.test.ts` 15 条：八种模型写法、缩写需显式 `name`（归一化不做缩写展开）、
短键不得偷长键（`population` 不匹配 `population_m:`）、canonical 行不再被吞进上一个值、CJK display 不受影响。
`npx vitest run` → **16 files / 353 passed**（原 338）。

实现过程中踩到两个自己的坑（记在这里以免重犯）：

1. 把 pattern 当 `key` 传给 `getObjectKeyRegex` 会**二次转义**（`[\s_\-]*` 变字面量），所有匹配静默失效
   → 新增 `keyPatternRegex(pattern)` 作为唯一入口。
2. `propertyKeyInfos` 默认过滤 skipped 属性，导致 `$source` 行不再是键边界而被吞进上一个值（skip 属性**必须**仍被识别为键）。

## I-11（2026-11-08 实测）未声明的 `key:` 行被**吞进上一个值**（值无边界）

当时的复现脚本 `dbg9.ts` 已删除；该边界现由 `test/nobj-tolerance.test.ts` 固定（declared-only vs any-field-line 两种边界规则）：

| 输入 | 输出 |
|---|---|
| `Capital: Berlin\nOfficial language: Italian` | `{"capital":"Berlin","language":"Italian"}` |
| `Capital: Berlin\nlanguage: Italian` | `{"capital":"Berlin\\nlanguage: Italian"}` |
| `Capital: Berlin\nregion: Corsica\nOfficial language: Italian` | `{"capital":"Berlin\\nregion: Corsica","language":"Italian"}` |

即：**长得像 `key: value` 但不匹配 schema 的行，不会终止上一个字段**。
JSON/YAML 都会把这种行当边界（YAML 甚至会直接报错）。

写侧基准里 hazard 语料 40 个 wrong 字段**全部是这个机制**，不是类型污染：
`got="yes\nhighest_mountain: Kilimanjaro\nlongest_river: N/A\n..."`（`goldTextInRaw=true`、`gotTextInRaw=false`）。

**D2 的准确状态（`src/nobj-parse.ts:293`）**：`full` 下未声明键确实进结果，但被三个条件同时把守：

```js
if (line.indent === baseIndent && (isDirective || i > maxKnownLineIdx)
    && !displayNames.includes(dynamicKey) && !propKeys.includes(dynamicKey))
```

1. `i > maxKnownLineIdx`：未声明键**只在最后一个已声明键之后**才被保留。**夹在已声明键中间**的未声明键不会被保留——
   而且由于没有任何规则终止上一个值，它被**吞进上一个字段的值**（比丢弃更糟：污染）。这就是 D2 的"位置限制"的实际代价。
2. 第三个条件（旧写法，精确字符串比较）让**声明了 `name` 的 canonical 键**既进不了 Phase 1（只匹配 display）
   也进不了 Phase 2（被 `propKeys.includes` 排除）→ 必然被吞。**已修**：改为 `normalizeKeyName` 比较，
   canonical 与 display 都在 Phase 1 匹配（见 I-10 实现说明）。

需要裁决：

1. **边界规则**：`key: value` 形状的行是否总是新字段（哪怕键未声明、哪怕 profile 会丢弃它）；
2. 还是反过来：只有缩进/续行标记才允许值跨行（现在的行为等于"任何不认识的行都是续行"）。

**负责人裁决（2026-11-08）：nobj 应当按 schema 声明的类型来**——类型保护本身已验证有效
（`type:'string'` 下 `yes→"yes"`、`0644→"0644"`、`null→"null"`、`N/A→"N/A"`、`119→"119"`，
整块 ``` 包裹也保持，见 `test/nobj-model-output.test.ts`）。剩下的 wrong 全是 I-11 的边界问题，不是类型问题。

## 附：写侧观察到的模型行为（不是 NObj 缺陷，供规范参考）

- **结构塌缩**：`nobj` 写臂 + hazard 语料下，MiniCPM5-1B **8/8 行**把键名全部丢掉，只输出值序列：
  ` ``` france / Berlin / Italian / 0644 / yes / N/A / 12 / 213 / 119 / null / 1789 / no / ... ``` `
  同一模型在 plain 语料的同一写臂下正常输出带键的行（81.3% 可恢复）。
  → 值本身"看起来像垃圾"会让小模型放弃结构。是否要"按 schema 顺序定位取值"的容忍，属于**实验后再决定**的规范决策（负责人：先实验分析，不提前实现）。

## I-12（2026-11-08 实测，最小复现现由 `test/nobj-parse.keyname.test.ts` 固定）**JSON 形态里"含空格的键"被错切**

| 输入（schema 已声明这些键） | `full` | `core-0.1` |
|---|---|---|
| `{"Capital": "Berlin", "Country": "France"}` | ✓ | ✓ |
| `{"Capital": "Berlin", "official_language": "Italian"}` | ✓ | ✓ |
| **`{"Capital": "Berlin", "Official language": "Italian"}`** | **`{"Capital":"\"Berlin\", \"Official","language\"":"Italian"}`** | 同左 |
| `{"Official language": "Italian", "Capital": "Berlin"}`（空格键在行首） | ✓ | ✓ |
| 多行 JSON，空格键在第二行同一行内 | ✗（同上） | 同左 |

要点：

- **不是 `json-repair` fastpath 的问题**：`core-0.1` 输出完全一样（core 不走 fastpath）。
- 症状是**一行里只能认一个键**：第一个键的值吞到下一个引号，残余文本再被当键（`language"`）。
  单 token 键时侥幸正确，空格键时暴露。
- **相关性极高**：模型写 JSON 时，自然语言字段名**就是** `"Official language": "Italian"`；
  而 `stringifyNObj` 带 `name` 时输出的也正是 display name。也就是说我们自己的输出习惯会喂出这个输入。
- **语料缺口**：现有伪 JSON 用例（`rul-inf-full-006` 等）键名全是单 token，从没覆盖空格键。

待裁决的修法（不要我单方面定）：

1. 让**通用键正则**也接受空格（`[^\s:：\n]` → 允许空格并靠冒号收尾），风险是值里的 `xxx: yyy` 文本更容易被当键；
2. 或者明确规范：**一行只允许一个字段**，JSON 单行多字段属于不在 NObj 语法范围内的输入（那就该干净地拒绝/降级，而不是产出污染值）；
3. 或者 fastpath 条件放宽：文本以 `{` 开头就尝试 JSON 解析（含空格键的合法 JSON 走 fastpath，非法的再降级）。

## I-13（已实现 + 已修）档位收口：别名归一化属 `full`；**写侧原来忽略档位**（数字截至 2026-11-09，a326f30；当前值见 `conformance/REPORT.md`）

按裁决把标签归一化收成 `full`：`propertyKeyInfos` 在 `core-0.1` 只用**字面 canonical 键**（`name` 与归一化都不参与），
`full` 才用 canonical + display + 归一化模式；`knownKeyNames` 也随之分档（core 精确比较，full 归一化比较）。

**顺带被往返性质测试抓出一条真 bug**：`stringifyNObj` 无视档位，`core-0.1` 渲染时也写 display name
（`Official language: Italian`），于是 **core 自己写的文本 core 自己读不回来**（`parse(stringify(parse(t))) !== parse(t)`）。
已修：`useDisplayNames ?? (profile === 'full')`，core 渲染 canonical 键。
语料钉了两条档位对照用例：`kn-tier-core-001` / `kn-tier-core-002`。`npx vitest run` → **389 passed**（含往返性质 102 条）。

## I-14（新分歧，待裁决）**"什么是键"没有规范 → 两个实现真的分歧了**

`kn-tier-core-001`（输入 `Official language: Italian`，schema 只有 canonical `official_language`，core 档）：

| 实现 | 结果 |
|---|---|
| `nobj-py` | `{"Official language":"Italian"}`（把它当**未声明键**保留，D2） |
| `nobj-ref` | `{}`（通用键正则的键体不含空格 ⇒ 这行**根本不是键** ⇒ 整篇没有字段） |

同一个输入，一个实现得到一个字段，另一个实现得到空对象——**这就是"边界/键形"从未被规范化的代价**，
是 P2 想要的东西：按构造统计的实现间分歧率，第一条就落在键形上。

**负责人提出的键形谓词**（行首；冒号前非空格且是英文/有意义的中文、不是符号；冒号后至少一个空格再有内容）
在真实模型输出上离线测过（`bench/model-write/probes/field-label-detectors.py`，168 行原始回复 / 2076 行；判定标准="该行是否以 gold 标签开头"）：

| 检测器 | TP | FP | FN | 精确率 | 召回率 |
|---|---|---|---|---|---|
| `A` 现有通用键正则（键体不含空格） | 293 | 300 | 272 | 49.4% | 51.9% |
| `B` 提出的谓词（严格行首，不容忍前缀） | 493 | 143 | 72 | **77.5%** | **87.3%** |
| `B2` 谓词 + 允许 NObj 成员前缀（`- `、`# `） | 493 | 271 | 72 | 64.5% | 87.3% |

诚实说明：FP 里很大一部分是**真字段但标签形态不是 gold 形态**（A 的 FP 例：`"Country": "France"` 引号键；
B2 的 FP 例：`- country: France` 小写别名），所以三个精确率都是**下界**；
召回率对比是干净的（同一个 gold 集）：**谓词比现有正则高 35.4 pp**。

若把该谓词写进规范并实现到两档（键体允许空格、禁纯数字/`://`/空格数 ≤2、冒号前无空格、冒号后有内容或行尾），
`kn-tier-core-001` 的分歧就消失（两侧都得到 `{"Official language":"Italian"}`）。**待你点头再改 `src`。**

## I-15（实验方法学，不是解析器缺陷）**提示措辞本身是首要失败通道**

写侧措辞实验（原 `multiline-hint-test.ts`，脚本已删除；7 写法 × 提不提格式名 × 是否给占位例子，n=8/格，两个 reader 计分，条件与结论全在 `bench/model-write/README.md` P0 一节）发现：

- **换一种等价说法，2B 从 100% 掉到 0%**（`quoted` 条款改写前后）。语义相同，效应消失。
- 指令句会被**字面化进输出**：`Start your reply with the first name.` → 输出 `First name: First name`，随后原样回显数据块。
- 给 worked example 反而降低遵循率（`oneline`/shape：2B 88% → 13%；1B 38% → 0%）。例子必须用**与数据无关的占位内容**，
  否则测的是抄写而不是理解。

规范含义：任何"某种写法更好/更难"的结论都必须绑定**逐字提示文本**（版本号 + 原文入附录），并把**改写敏感性**作为报告项。

## I-14（已实现，两侧一致）键形规则：什么算一个键（数字截至 2026-11-09，a326f30；当前值见 `conformance/REPORT.md`）

裁决落地（2026-11-08）：**未声明键的"发现"用严格键形**——标签 1–3 个词（任何文字的字母/数字/`_`/`-`/`$`），
**冒号紧跟标签**（前面不能有空格），ASCII 冒号后必须有空格再有内容（全角 `：` 可以紧贴值：`首都：柏林`），
纯数字标签（`14:30`）不是键。**声明键仍按名宽松匹配**（`**Theme:** v`、`Capital:Berlin` 都能绑定）——
这是两条不同的判断，**不要叫"不对称"**（那个词会让人以为是 bug 或者暗示需要对齐）：
**声明键按名字匹配**——schema 已经给出名字，什么都不猜，只需确定强调标记和冒号的相对位置；
**未声明键按行形状发现**——只能靠形状，所以冒号规则必须严格，否则散文里一个冒号就变成一个字段。
代价明确记录成用例：`Capital : Berlin` 仍绑定声明的 `Capital`（`fl-002/003`），
未声明的 `Location : Berlin` 不算键（`fl-010/011`）。
**未声明键要不要参与、要不要结束上一个值，是 `boundaries` 开关和 `additionalProperties` 的事，默认关**（`declared-only`）。

- 新增语料 `conformance/cases/60-field-label-grammar.json` 11 条（`core-0.1` 为主），含两侧对称钉死：
  `fl-010/fl-011`（未声明 + 空格不合规则 → 不是键）、`fl-002/fl-003`（声明键 + 同样形状 → 仍绑定）。
- 新增单测 `test/nobj-parse.fieldlabel.test.ts` 36 条（接受/拒绝清单、两档一致性、**同行剩余文本不得再当键位**）。
- 实测的档位边界（不是我推测的）：`**Official language**: Italian` 在 `core` 下 **JS 参考实现剥强调、Python 不剥**
  → 该用例移到 `full`，档位定义里"标签周围的 Markdown 强调"归属被明确成 FULL 特性。
- 实现过程踩到的两个坑（写下来避免复发）：
  1. 把冒号规则写成"消费式"会把**值的首字符吃掉**（`Note: hello` → `ello`，283 条测试红）——必须零宽断言。
  2. `\1`（强调闭合回引用）写在 TS 模板字面量里会变成八进制转义，编译报
     `Legacy octal escape sequences cannot be used in template literals`——用独立常量 `'\\1'` 拼接。
- 写侧实测：键形规则本身对这 64 条模型回复 **零增益**（recall 387.5 → 387.5）。
  它的价值是**跨实现一致性**（下面 I-15 之前 6 条 py 分歧全部来自键形未规范）而不是字段回收。

## I-15（已实现）四个功能开关，不是新档位（数字截至 2026-11-10，ce6fe6a；当前值见 `conformance/REPORT.md`）

按裁决把容忍度做成**具体功能开关**（默认值 = 现状，不加 preset、不加统一 resolver）：
`keyNames: 'literal' | 'normalized'`（默认按档位：core 字面 / full 归一化）、
`boundaries: 'declared-only' | 'any-field-line'`（默认 `declared-only` = 现状）、
`fences: 'extract' | 'off'`（默认 `extract`）、`pseudoJson: 'repair' | 'off'`（默认 `repair`）。

`boundaries: 'any-field-line'` 的作用点就是 I-11：一条"键形状"的行即使不保留，也必须结束上面的值。
实现细节：`additionalProperties` 决定保留与否（`matchedSchema` 为 null 正是"不许未声明键"），
边界与保留**分开**，这正是之前把两者混在一个 gate 里导致"夹在中间的未声明键被吞"的根源。

写侧实测（同一批 64 条模型回复，只换开关；`npx tsx bench/model-write/report.mts bench/model-write/out/writer-1b.jsonl`，8 格合计）：

| reader | recall | 错误值 | 碎片字段 |
|---|---|---|---|
| `nobj_schema`（默认 full） | 387.5 | 68.9 | 176 |
| `nobj_bounded`（+ `boundaries: 'any-field-line'`） | **412.5** | **43.9** | 224 |
| `line_clean`（bench 实验 reader，额外清 JSON 残渣） | 569.0 | 0.0 | 48 |

**16 条吞并全部消除，25 个字段从"错误值"变回"可用字段"**；剩下的差距是 JSON 残渣清理，不是边界。
副作用诚实记录：碎片字段 176 → 224（多出的键需要上层过滤，但错误值不可恢复，所以这个交换是划算的）。
`keyNames`/`fences`/`pseudoJson` 三档语义另测（`test/nobj-tolerance.test.ts` 14 条），
其中发现并修掉一个真 bug：**`keyNames:'literal'` 时 `full` 会把 display-name 字段整个丢掉**
（display-name 参与"已知键"排除，但字面匹配又不接受它 → 字段消失），现按 `keyNameMatchMode(options)` 统一。

## I-16（实验事实，暂不改代码）值里含引号：解析侧已支持，写侧规则不可靠

解析侧事实（`NObjParseNext`，无需新代码）：双引号、**单引号都会剥离**；`\"` 转义能正确还原；
**引号不配对不修**（`Note: "closed` → 值里留一个 `"`）；渲染器 `stringifyNObj` 目前**总是**双引号 + 转义内部 `"`。

写侧实验（`bench/model-write/long-value-quoting.mts`，1B，n=6/格，两 reader 计分）：
提示因子 = 值只含 `'` / 只含 `"` / 两者都含；写法 = 双引号 / 按内容翻转引号（不转义）/ 缩进块 / 一行不引号。

| 值类别 | 双引号 | 翻转引号 | 缩进块 | 一行 |
|---|---|---|---|---|
| 只含 `'` | 0 | 0 | 0 | 0 |
| 只含 `"` | 33 | 0 | 0 | 17 |
| 两者都含 | 33 | 67 | **83** | 33 |

转义产出率 **0.0 次/条**：模型不写反斜杠，`flip` 规则也不被遵循（除了"两者都含"这一类歪打正着）。

**但这轮结论还不能用来改代码**，因为 fid 里混进了三个提示污染（与 P0 措辞实验同一类）：
提示里的模板片段 `NAME: VALUE` 被当成字段名输出（`NAME: SQU-0`）、整行大写化（`THE FARMER'S MARKET CLOSE…`，还带拼写损坏）、
以及 `Site: :sq-0` 这种冒号噪声。下一轮必须：提示里不出现 `X: Y` 形状、打分增加大小写不敏感对照、n≥12，
否则测的是抄写与漂移，不是引号策略。裁决建议：在那轮之前不动 `textify`/`stringifyNObj` 的引号策略。

## I-17（工具 bug，已修）runner 静默失败 + 过期结果被当成现值

我在测强调规则时连续用 `npx tsx conformance/run-ts.ts conformance/results-nobj-ref.json 2>/dev/null`
—— 那条命令其实**一直失败**（`run-ts.ts` 的默认实现路径 `ai-tool-agent/src/libs/ai-script/nobj-parse.next.ts` 已不存在），
错误被 `2>/dev/null` 吞掉，`report.ts` 于是读的是**旧的** `results-nobj-ref.json`，报告照样打印"0 divergences"。
包内参考实现的正确跑法是 `conformance:ref` = `vitest run conformance/conformance.test.ts`（它才写这个文件）。

修法（不是只提醒，是让过期不可见变成不可能）：

- `report.ts` 现在把每个 `results-*.json` 的 mtime 与 `src/`、`conformance/cases/` 里最新文件比较，
  过期就打 `STALE: ... re-run its runner before reading this report`（已实测能触发）。
  保守过头的地方：改 `src/` 也会说 py 结果过期（py 只依赖 cases），宁可吵也不要静默。
- 新增一条命令：`pnpm conformance:all`（ref → py → report 串起来，前一步失败就不出报告）。

同一类 bug 第二次出现（第一次是 bench 的 CLI `--x=y` 静默失效）。共同点：**条件/步骤不写进产物，失败就不留痕迹**。

## I-18（裁决：我实现错了一次，测试期望被我改成迁就实现，已回滚）强调标记分层（数字截至 2026-11-09，a326f30；当前值见 `conformance/REPORT.md`）

**我犯的方法错误**：为了让"字符串值原样"这条我自拟的规则跑通，我把 `test/nobj-parse.removeMarkdown.test.ts`
里 5 条既有断言改成了新行为（`**Bold Text**` → `**Bold Text**`、`Note: **Please execute this**` → 保留 `**`）。
你指出：`NObjParseNext` 默认就是 `full`，那这些断言就该报错——**full 下对值也要处理 markdown**。
已全部 `git checkout` 回滚到 HEAD 期望，改成实现符合契约。教训同 I-17：**测试期望是契约，不能跟着实现漂**。

**最终规则（按档位）**：

- `full`（生产默认）：`emphasis: 'unwrap-lines'`。文本里的 markdown 噪音要清，**包括值**。规则本身保守：
  只重写"整行被强调包裹"（`**Note: value**`）或"强调标签开头"（`**Note**: value`）两种；
  **行中间的强调是内容**（`about **68 million** people` 原样、`a * b + c * d`、`my_variable_name` 都不动）。
- `core-0.1`：`emphasis: 'keep'`。最小实现没有 markdown 层，文本字节原样（独立 Python core 就是这个行为，现两侧一致）。
- `emphasis` 开关可显式强制任一侧（`{ emphasis: 'keep' }` 在 full 下也原样）。
- 字段标签**不依赖这个开关**：`**key**: v`、`**key:** v` 由键名匹配器容忍，`emphasis:'keep'` 下也能绑定
  （这正是 core 里 `em-005` 探针的行为差所在）。
- 非字符串类型的值：类型解释前剥掉包裹强调（`Count: **42**` → `42`），已钉 `em-008/009`。

命名按你的意见：`MarkdownEmphasisMode = 'keep' | 'unwrap-lines'`（不叫 `unwrap-wrapped-lines`）。

语料现 14 条强调用例，新增 3 条钉档位：

- `em-012`（full，判定）：`Note: **wrapped value**` → `wrapped value`。
- `em-013`（core-0.1，判定）：同一输入 → `**wrapped value**`，**nobj-py 与 nobj-ref 都通过**（档位差异被规范成规则，不再是实现差异）。
- `em-014`（full，判定）：行中强调是内容。

当前状态：单测 20 files / 496 passed；语料 139 条，`nobj-ref` 133 判定通过 / 0 失败 / 6 探针，
`nobj-py` 67 判定通过 / 0 失败 / 72 探针 / 69 跳过；3 条分歧全是待裁决探针本身。

## I-19（结构与命名）新功能单独成文件；类型名要能脱离上下文读懂（数字截至 2026-11-09，a326f30；当前值见 `conformance/REPORT.md`）

要求：新增功能单独成文件（KISS），类型名精确（类型出现在 import 里时没有任何上下文），
`FenceMode` 之类的名字不合格。拆分后：

| 文件 | 只管这件事 | 主要导出 |
|---|---|---|
| `src/field-label.ts` | **什么算一个键**（I-14 键形语法） | `fieldLabelOfLine`、`lineLooksLikeField`、`getGenericKeyRegex`、`FIELD_LABEL_PATTERN`、`DECLARED_KEY_COLON_PATTERN`、`DISCOVERED_KEY_COLON_PATTERN` |
| `src/key-matching.ts` | **文本里的标签 ↔ schema 属性** | `getObjectKeyRegex`、`keyPatternRegex`、`isKeyMatch`、`removeKey`、`normalizeKeyName`、`keyPatternsOf`、`propertyKeyInfos` |
| `src/markdown.ts` | **文本清洁**（``` 围栏、`@` 行、空边、强调） | `removeMarkdown(text, MarkdownOptions)`、`markdownOptionsOf` |
| `src/options.ts` | 唯一选项词表 + 档位默认 | `keyNameMatchMode` 等 |

类型改名（旧 → 新）：`FenceMode` → `MarkdownFenceMode`；`KeyNamesMode` → `KeyMatchMode`；
`BoundaryMode` → `FieldValueBoundaryMode`；`PseudoJsonMode` → `PseudoJsonRepairMode`；
`Line` → `TextLine`。常量同样按"它到底描述什么"命名：`COLON_FORMS` → `DECLARED_KEY_COLON_PATTERN`、
`FIELD_COLON_SHAPE` → `DISCOVERED_KEY_COLON_PATTERN`（名字里就写清"声明键用的冒号形态"和"发现键用的冒号形态"，
这两个不是一回事，见 I-14）。

`removeMarkdown` 不再是"写死一条策略"的通用函数：签名变成 `removeMarkdown(text, { fences, emphasis })`，
`emphasis: 'keep' | 'unwrap-labeled-lines'`，默认 `keep`（I-18 裁决），旧行为通过开关可达
（新增 `test/nobj-emphasis.test.ts` 钉住两侧）。解析器把 `options.emphasis` 透传下去。

拆分是纯搬迁：语料 130 条结果一字不差（`nobj-ref` 126 / 0 / 4 探针，`nobj-py` 66 / 0 / 64 / 63 跳过），
bench 侧对同一批模型输出的重打分也无变化。单测 19 files / 481 passed。

## I-20（已修）选项默认值在解析递归里被反复推导；默认档位没有契约

你指出的两件事，都成立：

1. **默认档位确实是 `full`**（`resolveOptions` 里 `options.profile === 'core-0.1' ? core : full`），
   也就是说 `NObjParseNext(text, schema)` 不带 options 就是生产配置。但这句话只存在于实现细节里，
   没有任何东西钉住 → 新增一个开关、或某处写 `options.x ?? 某默认`，默认值就会在层与层之间漂移。
2. **`resolveOptions` 在 `src/nobj-parse.ts` 里被调了 7 次**（`parseObject`、`parseArray`、
   `parsePrimitive`、`parseOneOf`… 每层每次节点都在重新推默认值），入口反而是裸 `options.fences ?? 'extract'`。

改法：

- `ResolvedNObjOptions` 现在 **extends `NObjOptions`** 并把所有开关填齐
  （`keyNames` / `boundaries` / `fences` / `emphasis` / `pseudoJson` / `emptyValue` / `skipDirectives` /
  `fillMissing` / `isCore`）。
- `NObjParseNext` 入口 `const resolved = resolveOptions(options)` **一次**，递归函数签名全部改成
  `options: ResolvedNObjOptions`，内部一律直接读字段。全文件 `resolveOptions(` 调用数 = 1（已断言在测试外的脚本检查里）。
- `resolveOptions` 对已解析对象**幂等**（`{...options}` 打底），所以各公开入口各自解析一次不会互相冲突；
  `adjustNObjValue` 内部递归拿的是解析后的对象（新增 `adjustResolvedNObjValue` 给"自己已解析"的调用方用，
  解析器走这条路，避免二次解析）。
- `stringifyNObj` 同样入口解析一次，`useDisplayNames` 的档位默认从 `resolved.profile` 取，不再自己写 `?? 'full'`。
- 新增 `test/nobj-defaults.test.ts`：**把"不带 options 的默认配置"钉成一个对象**
  （`profile:'full'`、`keyNames:'normalized'`、`boundaries:'declared-only'`、`fences:'extract'`、
  `emphasis:'keep'`、`pseudoJson:'repair'`、`emptyValue:'drop'`、`fillMissing:false`），
  并断言幂等、断言 core 是显式 opt-in（`profile:'core-0.1'` 下 display name 不绑定、渲染写 canonical key）。

## I-21（待裁决）`fences` / `pseudoJson` 在 core-0.1 里也是默认开的，和我之前的文档矛盾（数字截至 2026-11-09，a326f30；当前值见 `conformance/REPORT.md`）

我此前在 I-15 写"伪 JSON 走修复通道是 full 特性"，并计划"补一条 core 反向测试：core 里不得把伪 JSON 当 JSON"。
实测（`dist/index.mjs`，同一 schema `{Name:string}`）：

| 输入 | 无 options | `core-0.1` | `pseudoJson:'off'` | nobj-py（core） |
|---|---|---|---|---|
| ` ```json ` 围栏包 JSON | 解析出字段 | **同样解析出字段** | — | `{}` |
| ` ```france ` + NObj 体 | 解析出字段 | **同样解析出字段** | — | 值尾残留 ` ``` ` |
| `{ Name: Alice }` | `{"Name":"Alice"}` | `{"Name":"Alice"}` | `{}` | `{}` |
| `{ "Name": "Alice" }` | `{"Name":"Alice"}` | `{"Name":"Alice"}` | `{}` | `{}` |

也就是说：**档位没管这两个容错，开关管**。`src/markdown.ts` 的注释还写着"`fences:'off'`（core-0.1）"，属于文档错。

已把事实钉成语料 `conformance/cases/80-model-output-tolerance.json` 6 条：
`tol-001..004`（full，判定：围栏 unwrap、假造语言标签的围栏、`fences:'off'` 值里留标记、`pseudoJson:'off'` 不修）
`tol-005/006`（core，**探针不判**：JS core 也剥围栏/也修 JSON，py core 都不做）。
报告里现在 **3 条分歧，全部是待裁决探针本身**（`em-005`、`tol-005`、`tol-006`）。

要裁决的是同一个问题的两面：**core-0.1 是否要求实现者复制这些模型容错？**

- 方案 A（与既有原则一致）：`fences` / `pseudoJson` 的默认值按档位走——core 默认 `off`，full 默认 `extract` / `repair`。
  效果：py core 现状即合规，`tol-005/006` 转成判定用例（期望 `{}`），"core 反向测试"的计划自动完成；
  **生产默认（full）一字不变**，只影响显式请求 `profile:'core-0.1'` 的调用方。
- 方案 B：宣布它们是档位无关的通用容错 → py core 必须实现围栏识别 + JSON 修复，
  等于把依赖和状态机塞进"最小实现"，core 的"可独立复现"卖点变弱。

我倾向 A（core 保持可独立复现的字节预测行为，容错集中在 full），但这会改变 core 档位的既有行为，等你定。

## I-21（已按方案 A 实现）模型输出容错属于 full；core-0.1 字面取文（数字截至 2026-11-09，a326f30；当前值见 `conformance/REPORT.md`）

裁决 A 落地：`resolveOptions` 里
`fences = options.fences ?? (isCore ? 'off' : 'extract')`、`pseudoJson = options.pseudoJson ?? (isCore ? 'off' : 'repair')`、
`emphasis = options.emphasis ?? (isCore ? 'keep' : 'unwrap-lines')`、`keyNames = keyNameMatchMode(options)`（core 字面）。
**生产默认（不带 options = full）一字未改**，只改变显式请求 `core-0.1` 的行为。
默认值契约测试 `test/nobj-defaults.test.ts` 现在同时钉住 full 与 core 两套完整默认对象。

顺着"A 的精神"把边界划清了：**语法档位无关，容错才是 full**。据此修了 Python core 三处（都是语法侧）：

1. `BULLET_RE` 要求 `-`/`*` 后必须有空白：`**key**:` 是强调不是列表项（原来 `**Name**: Alice` 被当 bullet 跳过）。
2. 声明键的标签允许被强调/引号包裹（`**Name**:`、`"Name":`），并新增 `WRAPPED_KEY_RE` 处理
   **冒号在强调内部**的 `**Name:** Alice`（原来 py 切出键 `**Name`、值 `** Alice`）。
3. 声明键前的成员前缀（`- Name: Alice`）在 core 也认（原来声明相搜索直接跳过 bullet 行）。

语料侧：`em-005` 由探针改为**判定**（两侧都 `{"Name":"Alice"}`），并新增
`em-015`（core：`**Name:** Alice`）、`em-016`（core：`- Name: Alice`）、`em-017`（core：`**bold** text` 不是键）、
`tol-001..004`（full：围栏 unwrap、假造语言标签的围栏、`fences:off` 值里留标记、`pseudoJson:off` 不修）、
`tol-005/006`（core：围栏与伪 JSON 按字面处理，由探针转判定）。
当前：**语料 142 条，`nobj-ref` 139 判定通过 / 0 失败 / 3 探针，`nobj-py` 73 判定通过 / 0 失败 / 69 探针 / 69 跳过，
两实现零分歧**；单测 20 files / 512 passed。剩余 3 条探针仍未裁决：I-12（单行 JSON 内含空格的键）、
显式声明的 `$source` 是否覆盖 `skipDirectives`、`em-011`（bullet 前缀的键形状行是否结束上一个字符串值）。

## I-22（已结：根因是 json-repair 的带空格键名缺陷，owner 已修）围栏 + JSON 修复路径的测量曾被依赖 bug 翻错

我原先测出"``` 围栏快速通道净负收益"（full 387.5，关围栏 506.3，json 写臂 12.5→75.0），
机制写成"围栏里的多词键被 `jsonRepair` 切碎"。**根因判断错了**：那是 `@isdk/json-repair`
不支持带空格键名的缺陷（owner 已修）。修好后重测同一批 64 行输出：

| 变体 | 8 格 recall 合计 | vs full 默认 |
|---|---|---|
| full（生产默认） | 525 | — |
| `pseudoJson: off` | 525 | 0 |
| `fences: off` | 506.3 | **−18.7** |
| `boundaries: any-field-line` | 550 | +25.0 |
| `core-0.1`（全关） | 506.3 | −18.7 |

方向反过来：围栏 + 修复路径现在比关掉围栏**高 18.7**（json 写臂两格 75.0→81.3）。
"降级为兜底"的提案**撤回**，不再需要裁决。
顺带核实两件事：`extractCodeBlock` 返回的是**装箱 String**（`instanceof String`，带 `.lang` 属性），
把它原样传给 `jsonRepair` 与传 `.toString()` 结果完全一致——参数不是问题；
`jsonRepair` 现在能正确还原带空格键的单行 JSON，`{"Capital": "Berlin", "Official language": "Italian"}` →
`{"Capital":"Berlin","Official language":"Italian"}`（I-12 的引号版就此解决；
不带引号的 `{ Capital: Berlin, Official language: Italian }` 仍会把 `, Official language: Italian` 并进前一个值，
这条本来就有歧义，保留为探针）。

方法教训（进论文方法学附录）：**消融表必须打印第三方依赖的版本与构建时间**，
否则一次依赖修复会让上一版结论以"已发表数字"的形式留着。消融探针
（`bench/model-write/probes/reader-option-ablation.mts`，原名 `switch-ablation.ts`）会打印
`dependency: @isdk/json-repair <version>, entry mtime <iso>`。

## I-12 状态更新（2026-11-09 重测）：**已解决**（json-repair 修复后）

`nobj-ref` full 现在对以下三种单行伪 JSON 都给正确结果：

```
{"Capital": "Berlin", "Official language": "Italian"}   -> {"Capital":"Berlin","Official language":"Italian"}
{ Capital: Berlin, Official language: Italian }         -> {"Capital":"Berlin","Official language":"Italian"}
{ Capital: Berlin, "Official language": Italian }       -> {"Capital":"Berlin","Official language":"Italian"}
```

之前"不带引号的仍会并值"是我的错判：并值只在**后面的键没有在 schema 里声明**时发生，
那是 json-repair 的 `stringCaptureStrategy: 'aggressive'`（默认）语义——
**值只在已声明的键前结束**。实测对照（同一输入 `{ Capital: Berlin, Official language: Italian, Continent: Asia }`）：
schema 声明 3 个键 → 全对；只声明 2 个 → `"Official language":"Italian, Continent: Asia"`；
`stringCaptureStrategy: 'conservative'` → 全对。
这与 NObj 自己的规则同源（声明键按名字匹配；未声明键要靠形状发现），不是缺陷，是同一个设计选择。
`kn-probe-i12-017` 是否从探针转成判定用例（= 裁决"以 `{` 开头的文本先按 JSON 读"进规范）等你定。

## I-24（已实现）NObj 把**自己的** options 传给 jsonRepair，那边的开关一个都没生效

`src/nobj-parse.ts` 两处调用都是 `jsonRepair(text, schema, resolved as any)`。
`resolved` 是 NObj 的选项对象（`profile/emptyValue/skipDirectives/keyNames/boundaries/fences/emphasis/pseudoJson`），
而 json-repair 认的是 `keyMatching / additionalProperties / stringCaptureStrategy / coerceTypes …`。
两边名字不通，等价于**全部走 json-repair 默认值**，于是：

| NObj 侧承诺 | 伪 JSON 通道实际行为（实测） |
|---|---|
| `keyNames: 'normalized'`（`official_language` / `Official language` / `OfficialLanguage` 都是别名） | `keyMatching` 默认 `false` → `{ Official_language: Berlin, official language: Italian }` 得到 `{"Official_language":"Berlin, official language: Italian"}`，别名不生效 |
| `boundaries: 'any-field-line'`（未声明但像字段的行结束上一个值） | 默认 `aggressive` → 只有已声明键能结束值；`stringCaptureStrategy: 'conservative'` 才等价 |

可复现探针（脚本已删，命令在 bench README）：同一输入同一 schema，只加 `keyMatching: true` 或
`stringCaptureStrategy: 'conservative'`，结果如上表变化。（注：多余字段本身不改变结果，实测传
`{profile:'full'}`、`{keyNames:'normalized'}`、不传第三参与 NObj 整包结果一致——问题不是"参数坏了"，
是"参数根本没对上"。）

已实现（owner：肯定要映射）。`src/options.ts` 新增

```ts
export interface JsonRepairOptions {
  keyMatching: boolean
  stringCaptureStrategy: 'conservative' | 'aggressive'
}
export function jsonRepairOptionsOf(options: ResolvedNObjOptions): JsonRepairOptions
```

两处调用改成 `jsonRepair(text, schema, jsonRepairOptionsOf(resolved))`。映射：
`keyNames: 'normalized' → keyMatching: true`（core 的 `literal → false`）、
`boundaries: 'any-field-line' → stringCaptureStrategy: 'conservative'`、`'declared-only' → 'aggressive'`。
只映射有精确对应的两个开关，其余一律不传（`coerceTypes`/`additionalProperties` 仍未接，见下）。

实测（同一输入，只换开关）：

```
{ Official_language: Berlin }   full 默认        -> {"Official language":"Berlin"}     别名生效
{ Official_language: Berlin }   keyNames:literal -> {"Official_language":"Berlin"}
{ Capital: Berlin, Continent: Asia }  默认        -> {"Capital":"Berlin, Continent: Asia"}
{ Capital: Berlin, Continent: Asia }  boundaries:any-field-line -> {"Capital":"Berlin","Continent":"Asia"}
```

判定用例 `tol-008`~`tol-011`（`80-model-output-tolerance.json`）+ 单测 `test/nobj-json-repair-options.test.ts`
把映射与四条行为钉住。writer 消融总数不变（525 / boundaries 550）——那批输出是行式的，
映射只在单行伪 JSON 上显形。遗留：`coerceTypes` 与 `additionalProperties` 还没接，
下一轮消融要测"伪 JSON 里的标量是否被 json-repair 抢先转型"（这与 NObj 的 schema 定类型可能冲突）。

## I-23（已裁决：不是 reader 缺陷，是提示词问题）整行引号 = 字符串

**Owner 裁决 2026-11-09**：引号内的东西**就是字符串**，必须按语义处理。
`"Notice text: Italian"` 的语义是字符串 `Notice text: Italian`，不是字段。
把引号里的内容当成别的类型是"顾头不顾腚"。写侧要靠**贴近后训练表达方式的提示词**解决，不改 reader。

据此把 Python core 的偏差修掉（它原先返回 `{"Notice text":"value\""}`——键认出来了、值里还留一个孤立引号）：
新增 `whole_line_quoted(content)`，整行被一对引号包裹时该行**不是字段行**。
`tol-007` 从探针转为**判定用例**（期望 `{}`）；`"Notice text": value`（只引号包住标签）仍然是字段，
因为被引号包住的是键、不是整行。两实现现在都返回 `{}`，语料零分歧。

实验侧的验证（`bench/model-write/long-value-quoting.mts`，见 `PROMPT=v7`）：把措辞改成靠近后训练表达的形状
（`"Notice text": "<...>"` 这类）并把"要抄的句子"放最前，**1B 的 indent 臂从 0 涨到 91.7 fid**，
2B 的 oneline/jsonish 到 **100.0**——原先归给"reader 不容忍"的失败几乎全部消失。
曾经提出的"整行引号 + 语法门"容忍（现 `bench/model-write/probes/whole-line-quote-rule.mts`）**不实现**，探针保留作为裁决依据：
它能 +47% 相对恢复，但那是在替错误提示词擦屁股。

提案（待裁决，已按"复用语法"收窄）：**只有当引号内部本身是字段形状时才剥整行引号** —— 用现成的
`lineLooksLikeField`（I-14 的键语法）做门，条件是 `行首引号 + 内部是 `label:` 形状 + 行尾是同种引号`。
不加门会连 JSON 行一起吃掉（`"Capital": "Berlin"` 首尾都是引号），加门后 writer 语料 **0/64 行被触碰**。

实测收益（`bench/model-write/probes/whole-line-quote-rule.mts`，只改预处理、重解析、重评分）：

| 记录集 | 含整行引号的行 | 精确恢复字段：现产 → 加 I-23 容忍 |
|---|---|---|
| `quote-2b-v5.jsonl` | 56/144 (38.9%) | 83 → **122**（+47% 相对） |
| `quote-2b-v6.jsonl` | 10/144 (6.9%) | 73 → 83（+14%） |
| `quote-1b-v3.jsonl` | 26/144 (18.1%) | 15 → 17（+13%） |
| `writer-1b.jsonl` | 0/64 (0.0%) | 无变化（证明门没有副作用） |

## I-25（实验结果）提示结构因子：块顺序、续写缩进单位、逐字模板天花板（`bench/model-write/README.md` P4）

fid%（每格 n=36，`temperature=0, seed=42, thinking off`）：

| 因子 | 臂 | MiniCPM5-1B | Qwen3.5-2B |
|---|---|---|---|
| 续写缩进单位 | 2 空格 | **91.7** | 86.1 |
| | 4 空格 | 50.0 | 63.9 |
| | tab | 55.6 | 63.9 |
| 提示块顺序（措辞完全相同，只调换先后） | 数据先→形状后 | **91.7** | indent 86.1 / oneline 100.0 / jsonish 100.0 |
| | 形状先→数据后 | **0.0** | indent 97.2 / oneline 38.9 / jsonish 5.6 |
| 逐字模板（给出目标行照抄） | oneline / indent / jsonish | 22.2 / 80.6 / 61.1 | **100.0 / 100.0 / 100.0** |

结论（写进协议条款的依据）：

1. **两空格续写**是唯一两侧都稳的缩进约定：要求 4 空格或 tab 时模型大量写成**零缩进**（1B 17/36、15/36；2B 36% 字段丢失），续写信号消失。
2. **块顺序是 (档位 × 写法) 的交互**，不是单向规律：1B 需要形状最后出现（91.7 vs 0.0），2B 对 indent 反过来更好但对 jsonish 从 100.0 崩到 5.6。单靠顺序能差出 **94 pp**，比读侧任何格式效应都大。
3. **逐字模板证明 reader 无损**：2B 三臂 100.0 —— `"Key": "value"`、引号包裹、`\"` 转义都能精确还原；此前所有 fid 损失都是模型遵从度损失。
4. **模型会把形状向自己的后训练习惯归一化**：让 1B 照抄 `"Notice text": "..."`，它 0/36 逐字复现，全部写成 `Notice text: "..."`（把标签引号抹掉）。
5. **greedy 服务端非确定性**：同措辞同档位两次跑，35/36 行 raw 一致，1 行不同 → 单格 ~3 pp 抖动（v7 indent@2B 88.9 vs 86.1）。论文里所有对比必须用配对检验（McNemar）并报重跑次数。

## I-26（新发现，待裁决）伪 JSON / 围栏通道**绕过** NObj 的值层；`coerceTypes` 也救不了声明为 string 的数字

实测（`npx tsx bench/model-write/probes/json-channel-coercion.mts bench/model-write/out/writer-1b.jsonl`，40/64 行走 JSON 通道）：

```
mapped today (keyMatching:true, aggressive)   exact 272/640 | 非字符串值 8 | 造出的键 56
+ keyMatching:false                           exact 208/640                        （I-24 映射在此语料 +64 精确字段）
+ additionalProperties:remove                 exact 272/640 | 造出的键 0
+ coerceTypes:false / true                    exact 272/640（与默认完全相同）
```

两个事实：

1. `src/nobj-parse.ts` 的两处 JSON 通道都是 `return await jsonRepair(...)`，**没有走 `adjustResolvedNObjValue`**：`emptyValue`、`skipDirectives`、类型解释这些值层规则在 JSON 通道里不生效，与行解析通道行为不一致。
2. 模型写 `"Population in millions": 12`（schema 声明 `string`）时，json-repair 返回**数字 12**：`coerceValue` 对严格 JSON 标量只在 `types` 含 number/integer 时做转换，不做 number→string。同一值走行解析通道（`Population in millions: 12` + `type: string`）则保持文本 `"12"` —— **同一 schema 同一值，走哪条通道决定类型**，这正是 NObj 反 YAML 式静默转型卖点被自己绕过的地方。

提案（等你裁决）：JSON 通道拿到结果后**同样过一遍 `adjustResolvedNObjValue`**（值层统一），并把 `additionalProperties: false → additionalProperties: 'remove'` 加入映射（实测造出的键 56 → 0，精确字段数不变）。`coerceTypes` 是否映射需要先在 json-repair 侧确认语义（当前它对"声明 string 的 JSON 数字"不做转换）。

## I-27（已修复）报告把一条用例数两遍，而且对过期结果照常放行（数字截至 2026-11-11，bc3ca5c；当前值见 `conformance/REPORT.md`）

三件事同时成立时，"0 divergences" 就不再是证据：

1. **列重叠**（I-6 早就点出，一直没修）：`report.ts` 的 `ungraded = match === undefined`，
   而 `skipped` 的条目本来就没有 `match` → 同一条被数两遍。
   实测 `REPORT.md` 里 `nobj-py` 一行是 `74 | 0 | 73 | 73`，相加 **220 ≠ 147**；
   `conformance/README.md` 还原样转述这张表。
2. **过期结果照常放行**：`STALE` 只 `console.error`。实测 `touch src/nobj-parse.ts` 后单跑
   `tsx conformance/report.ts`：两行警告，照样输出"无分歧"，`exit=0`。
   且守卫用 mtime，换机器 / 重新 checkout 后必然失真。
3. **runner 漏报用例＝无声**：少一条用例不会让报告变难看，只会让分母自己缩小。

修法（机制，不是提醒）：

- 新增 `conformance/corpus.ts`：语料只读一次，**判定 / 探针 / 跳过**三态定义在此唯一化
  （`expected: null` 属判定——把它当"没有期望"是 runner 悄悄停测的入口），
  并定义指纹算法：逐文件（按相对路径排序）`"<path>\t<sha256(bytes)>\n"` 再 sha256。
  `x-sep` 的 `/pat/flags` 复活也在这里唯一化（原先在 3 个 runner 里各抄一遍）。
- `report.ts` 拆成纯函数 `runReport(runs, corpus, stamps)` + 薄 `main()`。完整性检查
  （`STALE` 指纹不符 / 无指纹、`SUITE` 不符、`DUP` 同 id 两行、`UNKNOWN` 语料里没有的 id、
  `MISSING` runner 没报的用例）任一命中 → **不落盘，exit 1**；有分歧 → 落盘并 `exit 2`。
  指纹由 runner 写入 results（`stamps: {corpus, src}` + `deps`），
  `nobj-py` 按同一算法 stamp（它不读 `src/`，所以只 stamp corpus）。
- 报告不再只印一行"无分歧"，而是**三件事三分母**：
  engineering（`nobj-ref` 144/144，全档位）、paper-core（`nobj-py` 74/74，只覆盖 core-0.1 读侧，
  并把 73 条 skip 按原因列出）、cross-implementation（**74 条**双方都判的用例上 0 分歧 = 判定用例的 51%）。
  外加单实现证据清单（70 判定 + 3 探针）。

回归：`conformance/report.test.ts` 13 条（重叠计数、列和≠用例数即报错、指纹过期不落盘、
runner 漏报用例即报错、交叉分歧只按交集计、输出无时间戳可 diff、
真实 results 的列和断言、**跨语言指纹必须相等**）。

顺带写进报告的新事实（不是 bug，是覆盖面的口径）：`full` 的 68 条判定只有 1 个实现；
现存 3 条探针都是 `full`，`nobj-py` 直接 skip → 它们的 `DIVERGENCE_PROBE` 标签是历史记录，
今天不构成跨实现分歧。

## I-28（已修复）第二实现会**静默少判**：没 schema 就当不支持（数字截至 2026-11-11，5816d5d；当前值见 `conformance/REPORT.md`）

三处都在 `conformance/py/nobj_core.py` 的 runner 里，共同后果是"两个实现判的不是同一份语料"，
而报告照样显示 0 分歧：

1. **`"schema" not in c` → skip**，理由写的是 `no schema section in the example file`。
   受害的正是 `rul-inf-core-002`——**钉 D5"absent schema ≡ `{}`"的 core 判定用例**。
   也就是说，"无 schema 时 core 不推断"这条裁决只有单实现证据，而 py 的跳过理由把原因都写错了
   （它不是示例文件缺 Schema 段，是用例故意不给 schema）。
2. **`c.get("expected") not in (None, "DIVERGENCE_PROBE")` 把 `expected: null` 当成"没有期望"**。
   JS 侧用 `!== undefined`（`null` 属判定）。语料里目前没有 `expected: null`，一旦出现：
   ref 判、py 不判，两者都在"通过"，分歧数为 0。
3. **`def nobj_parse(text, schema, options=None)` 收下 options 然后整个丢掉**。
   目前无害（core 判定用例只有 1 条带 `options: {profile}`），但任何带 `emptyValue`/`boundaries`/
   `keyNames`/`fences`/`pseudoJson` 的 core 用例都会被一个**看不见开关的实现**判定通过 = 静默假阳性。

修法：

- `SUPPORTED_OPTIONS` 表把"core-0.1 的固定行为正好等于哪些开关值"写出来
  （`emptyValue: 'drop'`（D3）、`keyNames: 'literal'`、`boundaries: 'declared-only'`、`fences/pseudoJson: 'off'`）。
  不在表内的开关值 → `skipped("option(s) not implemented by this implementation: ...")`，
  可见且计入覆盖缺口；绝不"接受后忽略"。`nobj_parse` 去掉 `options` 参数。
- absent schema ≡ `{}`（D5），不再是"不支持"。
- `is_graded()/is_probe()` 与 `conformance/corpus.ts` 的 `isGraded()/isProbe()` 一一对应；
  `expected: null` 属判定（JSON 里"键缺失"与"值为 null"是两件事）。
- results 信封声明契约：`role: "paper"`、`profiles: ["core-0.1"]`、`kinds: ["object"]`、
  `read_only: true`、`options_supported: {...}`。

覆盖变化（报告里可见，不是修辞）：`nobj-py` 判定 **74 → 75**；跨实现交叉集 **74 → 75**（判定用例的 **52%**）。

回归：`conformance/second-impl.test.ts`（7 条）——`expected: null` 必须判、探针/descriptive 必须不判、
未实现开关值必须产生 skip、**语料里 core 用例用到的每个开关值都必须在 `options_supported` 表内**
（将来加一条带 `emptyValue: 'null'` 的 core 用例就会失败，逼你选：改档位文本、挪到 `full`、
或承认论文实现钉不住它）、每条 core-0.1 判定用例 py 必须 `match: true`。

顺带（同一动机）：`test/nobj-roundtrip.test.ts` 改用 `conformance/corpus.ts`，
删掉第三份 `x-sep` 复活逻辑复制。

## I-29（已修复）三条探针结案，外加两处"比较语义"分歧；语料本身开始被检查（数字截至 2026-11-11，5cc2995；当前值见 `conformance/REPORT.md`）

**探针裁决**（详见 `OPEN-QUESTIONS.md` 的 D9 与"三条原探针的裁决"）：`kn-probe-i12-017` → `kn-i12-017`
钉 JSON 优先（并补 `kn-i12-019` 反向用例：`pseudoJson: 'off'` 时同一行什么都不绑定）；
`kn-probe-skip-018` → `kn-skip-018` 钉"显式声明优先"，并补 `kn-skip-020` 钉 **skip ≠ drop**
（未声明的 `$source` 被 skip 时 `expectedDiagnostics: []`）；`em-011` 钉"声明键结束前值，前缀无关"。

**新分歧（D9）**：`em-104`/`em-105` 一加出来就炸——`Note: a` 后跟 `  *   x`，
JS 得 `"a\n*   x"`，py 得 `"a\nx"`（py 的 `Line` 无条件剥行首 `-`/`*`）。裁决：列表标记只在数组上下文是语法，
字符串续行字节原样；缩进是结构不是内容。py 修 `parse_scalar_block` / 标量续行（用 `l.text` 不用 `l.content`）。
这是本轮**唯一**需要改实现的裁决，其余三条 `nobj-ref` 实测即裁决。

**runner 的比较语义不一致**（同一类"静默"问题，I-27/I-28 的第四例）：
`conformance.test.ts` 里 vitest 用 `toEqual(c.expected)`（**对象键序无关**），
写 results 时却用 `JSON.stringify(actual) === JSON.stringify(expected)`（**键序相关**）。
`em-103` 实测 `{"Note":…,"Year":…,"Members":"x"}`，语料写 `{"Note":…,"Members":"x","Year":…}`：
**测试全绿，报告记 1 条分歧**。Python 侧一直是 `sort_keys=True`，所以两边判据根本不同。
修法：`corpus.ts` 出 `canonical()` / `caseMatches()`（对象键排序、数组保序、字符串只忽略行尾空白），
vitest 断言与 results 记录**同一个谓词**；`report.test.ts` 钉"键序不是语义"。

**语料开始被检查**（`corpus.ts: validateCorpus()` + `pnpm conformance:validate`，12 条测试）：
开关名拼错（`keyNamez`）、开关值越界（`emptyValue: 'nul'`）、`options.profile` 与用例档位矛盾、
没有 `expected` 又不是探针、探针没写 `ruling`、`full` 专属的 `expectedDiagnostics` 出现在 core 用例、
`skip_implementations` 拼错实现名、id 重复/形状不对、文件头 `suite`/`version` 过期——
**这些都不会让任何测试失败，只会让断言静默消失**。顺带把 8 个语料文件的头部统一成
`{"suite":"nobj-conformance","version":"0.1.0"}`（此前 5 个文件写的是 `nobj-conformance/0.1.0`、
生成文件根本没有 `version`），`extract-examples.ts` 改为从 `corpus.ts` 取常量。

覆盖变化：语料 147 → **154**，判定 144 → **154**（未决探针 **3 → 0**）；
`nobj-ref` 154/154，`nobj-py` 78/78，交叉集 78（判定用例的 **51%**），分歧 **0**。

## I-30（已修复）文档里的数字全过期了；现在文档被测试管着（截至 2026-11-11）

**症状**（本轮开写文档前实测）：`conformance/README.md` 写"生成物 11 条示例"，文件里是 **23** 条；
README 写"76 core / 71 full、41 条含 CJK、3 条探针"，语料实为 **79 / 75**、探针 **0**，而"含 CJK"从来没有定义
（按"键或值含 U+4E00–U+9FFF"数出来是 39）；`conformance/README.md` 的结果表还是 `144/0/3/0` 与 `74/0/73/73`
（那张表连列和都不等于用例数，见 I-27）；README 的往返句写 **140 条 / 22 条**，现为 150 条；
文档里的 `pnpm run nobj:conformance`、`pnpm run nobj:examples:check`、`pnpm run format:ts` **三个命令从来不存在**；
`wiki/license-arch.cn.md`、`wiki/papers-a-pool.cn.md` 两个相对路径在本包下解析不到（真实位置 `../../programable-prompt-engine/wiki/`）。

**根因不是粗心，是没有闸门**：语料每次增长，抄在文档里的数字就地失真，而没有任何测试会因此变红。
所以修法是三条：

1. **生成物是唯一数字来源**。README 首屏不再抄数字，只说"每条判定用例两实现一致、零分歧"，
   并把读者指向 `conformance/REPORT.md`（生成）与 `pnpm run conformance:stats`（分布）。
2. **数字要用的时候由命令产出**：新增 `conformance/stats.ts` = `pnpm run conformance:stats`，
   它同时**定义**"touch CJK"是什么（`touchesCjk`），并把每文件 core/full/graded/probe 分布打出来。
3. **`conformance/docs-hygiene.test.ts` 盯四件事**：文档里出现的每个 `pnpm <script>` 必须在
   `package.json.scripts` 里；文档里带路径的反引号引用必须存在；README 的一致性/往返段落里不得出现
   "数字 + cases/条/探针/含 CJK"；记账条目（`ISSUES.md` / `OPEN-QUESTIONS.md`）里凡是写了规模的
   条目必须在标题写明**数字截至哪天**。

**时间片是 git blame 出来的，不是我回忆的**：对每条含规模数字的行取 blame commit，取该条目内最晚的一次，
写进标题（`（数字截至 2026-11-09，a326f30；当前值见 conformance/REPORT.md）`）。历史条目正文一字未改。
本轮补了 13 条 ISSUES + 3 条 OPEN-QUESTIONS 标题。

**顺带纠正一处文档与代码的矛盾**：README 之前写 `nobj-py`"故意冻结不维护"，但 I-29 的 D9 已经改过它。
现表述为：**只跟随裁决，不跟随 JS 代码** —— 改它必须引用 D1–D9 或某条 ISSUES，
`conformance/second-impl.test.ts` 保证它对 `core-0.1` 每条判定用例全绿。

**并删掉 `conformance/run-ts.ts` 与 `conformance:cli`**（bfcf71e）：它的注释说参考实现还不在 `src/`，
默认 `--impl` 路径指向已不存在的文件，而它写出的 `--label nobj-standalone` 能给分歧表凭空造第三行。

## I-31（已修复）提交进仓库的 run log 让坏掉的实现全绿（截至 2026-11-11）

**实测过程**（先破坏再验证）：把 `conformance/py/nobj_core.py` 改成"每个解析出的对象丢掉第一个键"，
`nobj_parse('A: one\nB: two\n', …)` 返回 `{'B': 'two'}`。此时 `npx vitest run conformance` 的结果是
**204 passed**。重跑 `python3 conformance/py/nobj_core.py` 之后才出现 2 failed。

**根因**：`second-impl.test.ts` 判的是提交进仓库的 `conformance/results-nobj-py.json`（现已删），
而且**不校验它的 `stamps.corpus`** —— 只有 `report.ts` 校验。所以那 8 条断言判的是一张判定截图，
不是实现。`report.test.ts` 里那条同类测试甚至把这件事写成注释：
"stamps 取自文件本身，所以没人重跑 runner 的源码改动不会让本测试失败"。当时它是对的（报告要能重算），
错在把同一个豁免扩大到**测试**身上。

**为什么不能靠"记得重跑"**：`results-*.json` 两份合计 91KB（工程侧 57KB / Python 侧 34KB），
I-29 一个提交就给它们带来 241 insertions / 48 deletions 的噪音；而 `package.json` 的 `files` 白名单
里它们从来不存在 —— 不发布、不进论文（论文要的是"语料 + 两个实现 + 一条命令"），对包也没有价值。
唯一作用是让 `report.ts` 少跑一次。代价是它会伪造证据。

**改法**：

- 信封一律写入 `conformance/.out/`（新增 git 忽略规则）；两份 run log 从仓库删除（`git rm`）。
- `conformance/run-ref.ts`：进程内构建工程实现的信封（`refEnvelope()` / `refRow()` / `writeEnvelope()`），
  `conformance.test.ts` 只负责逐条断言 + 落盘，跑法与断言不再各写一份。
- `conformance/run-py.ts`：唯一知道"怎么调 Python"的地方；`pyEnvelope()` 用新加的
  `python3 conformance/py/nobj_core.py --stdout` 现场取信封。
- `second-impl.test.ts` / `report.test.ts` 的数据源改成现场执行的信封。原来的"指纹与跨语言一致"
  测试从**只能检查旧文件**变成**真正比较两侧现在的算法**。
- 新闸门 `conformance/run-logs.test.ts`：run log 不得被 git 跟踪、必须落在忽略目录、
  判第二实现必须执行它。破坏 `nobj_core.py` 而不重跑任何 runner，现在 = 2 failed。

**留下的规矩**：可再生的东西不进仓库，除非它带**指纹**并且是**给人读的结论**（`REPORT.md` / `REPORT.json`）。
测试判的是实现，不是实现某一次的输出。

## I-32（未决）声明键匹配的**大小写**在 core-0.1 上就被折了，两套实现因此相反（截至 2026-11-13，9682d3d 起实测）

**怎么发现的**：不是语料发现的，是 `bench/tolerance` 的宽容度阶梯发现的。同一批模型输出按 8 档 reader
重读，召回评了两路：一路让评分器自己归一化键名（`field-score` 的默认），一路**逐字**匹配声明名。
`hazard|yaml` 那 8 条在 L1（`core-0.1`）逐字只有 **18.8%**、归一化匹配 **50.0%**（红利 **31.3pp**），
到 L2（`keyNames: 'normalized'`）逐字也变成 **50.0%**（红利 **0.0**）。也就是说：默认那一路把
解析器的键名宽容度**完全看不见**了——评分器替解析器做了归一化。顺着这条差异往回查，才看到实现的分歧。

**实测**（同一 schema：`Country` / `Official language`）：

- `nobj-ref`（`src/`，`profile: 'core-0.1'`）：`country: France` → `{"Country":"France"}`；
  `official_language: Italian` → 保留成自己的键 `"official_language"`。
- `nobj-py`（`conformance/py/nobj_core.py`，同一 profile）：`country: France` → `{"country":"France"}`。

原因在 `src/key-matching.ts`：`getObjectKeyRegex()` 无条件带 `i`。同文件的注释说 core-0.1
"matches the literal canonical key, so a minimal implementation stays byte-predictable"——
`keyNames: 'literal'` 实际只挡住**格式**折叠（`official_language` / `officialLanguage` / `OFFICIAL-LANGUAGE`），
**不挡大小写**。spec 文本与实现不一致。

**语料缺口**（脚本核过）：改这条之前的 154 条里，**0 条** core-0.1 用例的输入是声明键的大小写变体
（新增的探针之后是 1 条）。所以两套实现在这里相反，报告仍是 `0 divergence(s)`——证据源有洞，
不是实现有洞。这与 I-14 同类：语料没写的地方，第二实现就是自由发挥。

**本轮已收口**（不改语义）：新增探针 `kn-probe-i32-021`（`profile: 'core-0.1'`，
`expected: "DIVERGENCE_PROBE"`，`ruling` 指向本条）；`conformance/second-impl.test.ts` 把探针改成
**必须登记**（`OPEN_PROBES` 列出 id 与它等的台账条目，并检查该条目真的在 `ISSUES.md` 里）；
`bench/tolerance/ladder.mts` 的 L1/L2 标签改正——L1 是"声明键"（大小写照折），L2 买的是**格式折叠**，
并加了一个测量测试钉住 `L1 → ['Country','official_language']`、`L2 → ['Country','Official language']`。

**待裁决**（改哪边都会改变第二实现的结果，所以先写裁决再动实现）：

- **路 A**：承认"声明键匹配大小写不敏感"属于 core-0.1 → 改 spec 文本（`keyNames: 'literal'` 的定义
  写明只管格式），`nobj-py` 对齐 JS。代价：core 的"字节可预测"承诺变窄，第三方最小实现必须实现折叠。
- **路 B**：core-0.1 严格逐字（JS 去掉 `i`）→ 代价实测过一部分：`hazard|yaml` 那批里 31.3pp 的字段
  本来靠大小写/格式命中，严格逐字后要靠 L2 才救得回来。生产用 `full`，不受影响；受影响的是 core 档用户。

裁决前，这条在报告里显示为 **open disagreement**（见 I-33），不计入 divergence。

## I-33（已修复）报告把"缺裁决"数成 divergence，还把未判探针算进"双方都判分"的分母（截至 2026-11-13）

**症状**（加入 `kn-probe-i32-021` 当场暴露）：`pnpm conformance:all` 退出码 **2**、报告写
`1 divergence(s)`——把"语料还没有答案"和"实现判错了"压进同一个数；同时
`cross-implementation agreement` 写"over the **79** cases both grade"，而其中 1 条是**未判**探针，
分母混了状态。后果不只是难看：开一条探针像开了一次回归，人会停止写探针——而探针正是
I-32 这种洞的唯一发现渠道。

**修**：`findDivergences()` 拆成两个集合，`divergences`（可判用例上的失败/分歧）与
`openDisagreements`（未判探针上两侧实际值不同，`kind: 'open-probe'`）；`intersection()` 只数
**双方都判分**的用例（传 `gradedIds`）；退出码只由 `divergences` 决定；报告新增
`## Open disagreements — unadjudicated, not failures` 段，写明"这是缺裁决，不是回归"，并指向台账。

**测试**（先写后改）：`conformance/report.test.ts` 钉四件事——fixture 里 1 条可判一致 + 1 条探针两侧不同
⇒ `divergences === []`、`code === 0`、`openDisagreements === ['p1']`、`crossImpl.cases === 1`（分母只数判分的）。

**留下的规矩**：探针合法，但必须登记（`second-impl.test.ts` 的 `OPEN_PROBES` + 台账存在性检查）。
"0 divergence" 只允许表示"判分的用例上没有分歧"，缺裁决在报告里另有其位。

## I-34（已修复）四处文档把**工程产物**当论文主张卖；协议字段 `role: 'paper'` 邀请误引（截至 2026-11-13）

**症状**（改前实测）：`README.md`、`README.cn.md`、`paper/README.md`、`conformance/README.md` 四处都写
"A2 论文（规范 + 参考实现 + 一致性测试 + 两个独立实现 + 往返性质）"。这不是新框架下的论文主张——
论文测的是模型行为（C1 读、C2 撤除输出约束的边界、C3 键名松紧），而一致性套件**一次也没评过模型**。
协议里更糟：结果信封 `"role": "paper"`，第三方一看就以为自己是在生产论文证据。

**改了什么**：

- `paper/README.md` 重写为**三条主张 + 各自证据**表（C1 → `bench/model-read/`；C2、C3 → `bench/tolerance/`，
  辅以 `bench/model-write/`），并单列"不是论文主张（别引）"表：套件、`nobj-py`、往返性质、`REPORT.md`。
- 两处 README 的"与论文的关系"段改为 C1/C2/C3 + 一句"套件是工程侧保险"。
- `conformance/README.md` 开头声明本目录评的是实现、分母与论文不同、报告数字不要引成"格式对模型更好"。
- 协议：信封 `role` 的取值 `'paper'` → `'core'`（`conformance/py/nobj_core.py`、
  `conformance/second-impl.test.ts`、协议示例）。`role` 是声明性字段，旧值的第三方不会炸，
  但报告措辞按新语义走：`paper-core conformance` → **`core-profile independence`**
  （`REPORT.json` 的 `paperCore` 同步改名 `coreProfile`）。理由见上一段：字段名会被当成主张。
- 闸门（先写测试）：`conformance/docs-hygiene.test.ts` 新增两条——
  (1) 任何一行同时提到"论文/paper"和"一致性测试 / conformance suite / 两个独立实现 / 往返性质 /
  round-trip property"而没有"不是论文主张 / engineering"这类标记 ⇒ 失败；
  (2) `paper/README.md` 必须按顺序声明 C1/C2/C3，每行的证据路径必须存在，且 C1 指向 `bench/model-read`、
  C2/C3 指向 `bench/tolerance`。注入旧句子能复现红灯。
- 顺手把路径闸门的"缺失但已声明不存在"豁免从**只允许台账**改为**任何文档都行、但同一行必须有标记**
  （`paper/paper.md` 这类"尚未创建"的前瞻引用需要它；无标记的过期路径照样红）。

**顺带澄清**（免得有人去"修副本"）：`docs/README.md` 里的旧数字（当时写 147 条 / 3 探针 / "frozen on purpose"）
不是手抄漂移——`docs/` 由 `pnpm doc:md`（typedoc）生成，`.gitignore` 忽略，`release` 脚本 `clean` 后重建。
仓库里没有这份副本，闸门也不扫它。

## I-35（已修复）判据和被判的实现同仓：第三方要读判据，就得先拿到一个实现（截至 2026-11-13，418dd17）

**为什么算问题**：语料、裁决账本、报告生成器和 JS 参考实现都在 `packages/nobj` 里。第三方（或论文读者）
要看"判据是什么"，唯一路径是 clone 一个实现仓库、打开 `conformance/cases/`。这不是理论风险：
套件存在的理由就是**规格过拟合**——手里有一个实现再去写第二个，第二个会不自觉地照第一个抄。
拆分的判据是一句话：**判据必须能脱离被 judged 的实现被读到、被跑、被扩展。**

**改了什么**（`git tag pre-nobj-conformance-split` 先钉住旧状态）：

- 新包/新仓库 `@isdk/nobj-conformance@0.1.0`（本仓库同级目录 `../nobj-conformance`，与本仓库同样各自独立成 git 仓库）。
  迁过去：`cases/`、`examples/`、`py/`、`corpus.ts`、`report.ts`、`stats.ts`、`validate.ts`、`extract-examples.ts`、
  `run-py.ts`、`second-impl.test.ts`、`validate.test.ts`、`OPEN-QUESTIONS.md`、`README.md`。
  版本从 `0.1.0` 起，与 `SUITE_VERSION` 同步；加判据 minor、改判据 major。
- **留在本仓库**：`conformance/ISSUES.md`（工程账本）、`conformance.test.ts`、`run-ref.ts`、`report-cli.ts`、
  `stamps.ts`、`report.test.ts`、`run-logs.test.ts`、`docs-hygiene.test.ts`、`REPORT.md` / `REPORT.json`。
- **不发包的东西**：`run-ref.ts`（JS 跑法封装）。它是参考实现的镜像，发出去等于给第三方一份"照着抄的模板"，
  与本包存在的理由相反。所以套件的公开面 `src/index.ts` 里没有任何参考实现，README 明写这件事。
- **报告的所有者仍是本仓库**：套件包的 `pnpm --filter @isdk/nobj-conformance report` 只**打印**自检，不落盘。报告是关于"跑过哪些实现"的证据，
  只有一个实现的包没有资格出跨实现报告；提交版 `REPORT.md` 由 `conformance/report-cli.ts` 生成。
- 历史仍可在本仓库按旧路径查（`git log -- conformance/cases`）。没有用 `git filter-repo`/`subtree split` 保历史：
  那工具在本机不可用，且裁决本身有日期与指纹（见下）可追。**若日后要保历史**，`git subtree split -P conformance`
  可追加进新仓库，不必重做拆分。

**没坏的东西（这才是拆分的硬回归点）**：语料指纹 `d35ecabc7163fe63` 在搬迁前后**逐字节不变**——因为算法只数
`cases/` 里的相对路径与内容，不数它在哪个仓库。跨语言指纹是内容寻址的，所以"换仓库"不影响判据身份。

**闸门**（两边各一套，各自扫自己的文档）：

- 本仓库 `conformance/docs-hygiene.test.ts`：命令/路径**跨包解析**（`MOVED` 表把旧路径映射到套件包）；
  `pnpm --filter @isdk/nobj-conformance <script>` 必须在对面真的存在；教学文档引用判据时必须点名
  `@isdk/nobj-conformance`（否则等于指着一份已删的副本教人改判据）。
- 套件包 `test/docs.test.ts`：同一套规则反方向跑，并额外要求 README 写明"本包不导出参考实现""报告只打印"。
- 本仓库 `conformance/run-logs.test.ts` 新增：本仓库不得再留有语料副本（`conformance/cases/`、`cases/`、
  `examples/`、`conformance/py/` 必须不存在）；两个仓库各自的 `.out/` 必须被各自的 git 忽略、不得跟踪 run log。
- 语料指纹不变由 `run-logs.test.ts` / `docs-hygiene.test.ts` 的一致性断言间接钉住（`corpusStats()` 与
  `REPORT.json` 必须同数）。

**打包细节（实测）**：套件包第一次 `npm pack` 里出现 `py/__pycache__/nobj_core.cpython-313.pyc`——判据实现的
编译副本被发进判据包。`.npmignore` 挡不住（`files` 白名单优先），缓存还是测试自己跑出来的
（`run-py.ts` 调 python）。改法：`files` 点名 `py/nobj_core.py`；python 一律 `-B`；闸门 `test/pack.test.ts`
现场 `npm pack --dry-run --json` 检查——没有缓存、没有 run log、语料与 `dist` 与 LICENSE 在、
且 `run-ref` / `nobj-ref` 不在包裡。发布物 50 个文件。

**代价（记账，别假装没有）**：一次 `pnpm install` 才知道的耦合——见 I-36、I-37。跨仓库引用不能再用相对路径解析，
只能靠包名 + 指纹对齐；`@isdk/nobj` 的台账引用套件文件时，只有在本仓库能解析（对面仓库没 checkout 就跳过，
测试里显式写了这个分支）。

## I-36（已修复）合并两个 run 目录之后，同一个实现被判了两次（截至 2026-11-13，实测）

**实测**：拆分后第一次跑 `pnpm conformance:report`，表里出现 **三行**，`nobj-py` 两次：

```
| nobj-py | core | 78 | 0 | 1 | 76 |
| nobj-ref | reference | 154 | 0 | 1 | 0 |
| nobj-py | core | 78 | 0 | 1 | 76 |
```

报告同时把交叉一致的实现列表写成 `` `nobj-py` vs `nobj-ref` vs `nobj-py` ``，"双方都判分"的分母照旧显示 78。
**每一行的列和都等于 155**——所有既有完整性检查（`STALE`/`SUITE`/`DUP`/`UNKNOWN`/`MISSING`）全过。
原因：`report-cli.ts` 现在读两个目录（本仓库 `conformance/.out/` + 套件包 `.out/`），而拆分前留下的
`results-nobj-py.json` 还在本仓库那个被 git 忽略的目录里。语料没变，所以指纹相同，`STALE` 抓不到。

**为什么危险**：这不是多一行难看。同一实现被判两次会让"两个独立实现互相印证"那句话的分母出现一个
**自己跟自己一致的成员**——分歧数被压低，而这正是报告里唯一算跨实现证据的那一项。

**改了什么**：新增完整性码 `DUPIMPL`（`src/report.ts`）：同一 `impl` 出现在多于一个信封 ⇒ 拒绝出报告并 exit 1。
`loadRuns()` 的 `file` 字段改为带目录的完整路径，否则报错信息里两个同名文件无法区分、读者不知道该删哪个。
先写测试（套件 `test/report.test.ts`）再改代码；本仓库 `run-logs.test.ts` 另加一条：把两侧信封合并后
`impl` 必须唯一。顺手删掉了遗留的 `conformance/.out/results-nobj-py.json`。

## I-37（已修复）工程侧消费套件包的 `dist`：生成器会落后于源码；只发 ESM 还让工程侧直接崩（截至 2026-11-13，实测）

**实测两件事**：

1. `pnpm conformance:report` 报 `ERR_PACKAGE_PATH_NOT_EXPORTED`：`@isdk/nobj` 没有 `type: module`，
   它的 `tsx` 入口按 CommonJS 解析依赖，而套件包只发了 `import` 条件。⇒ 套件的 `tsup` 改为 **`esm` + `cjs` 双格式**
   （`shims: true`），`exports` 按条件给出 `index.js` / `index.cjs` 与各自的 `.d.ts` / `.d.cts`。
   连带的坑：CJS 里 `import.meta.dirname` 是 `undefined`，`src/run-py.ts`、`conformance/stamps.ts`、
   `run-ref.ts`、`report-cli.ts` 全部改用 `typeof __dirname !== 'undefined' ? __dirname : import.meta.dirname!`
   （本仓库 `corpus.ts` 早就这么写，拆分把它暴露给了别人）。
2. 加完 `DUPIMPL` 之后，`pnpm conformance:report` **仍然**接受了重复信封——因为它加载的是上一轮的 `dist`，
   新代码没进去。也就是说：**判据代码比源码旧**，而且这个偏差完全无声。

**改了什么**：

- 双格式产物（`esm` + `cjs`，`shims: true`），`exports` 按条件给 `index.js` / `index.cjs` 与
  `index.d.ts` / `index.d.cts`。所有从 `import.meta.dirname` 取路径的地方改回 `__dirname` 守卫
  （`src/run-py.ts`、本仓库 `conformance/stamps.ts`、`run-ref.ts`、`report-cli.ts`）。
- **不是"每次都重建"**（那样单独 clone 本仓库时 `pnpm --filter` 会直接失败——发布的依赖不是 workspace 成员）。
  新机制 `conformance/suite-build.mts`：`needsBuild()` 三态
  `build` / `up-to-date` / `published`——有 `src/` 就当 `src/` 里任何文件比 `dist/index.cjs` 新时重建；
  只有 `dist/`（从 registry 装的）就没事可做；**两边都没有 ⇒ 硬判 `build` 并失败**，绝不静默通过。
  `pretest` / `pretypecheck` / `preconformance:report` / `preconformance` 都跑它。
- 先写测试：`conformance/suite-build.test.mts` 6 条（源新于产物、产物新于源、**嵌套**源文件要算、
  registry 布局、什么都没有、当前 workspace 布局不反复重建）。
  注：`newest()` 必须递归——只看 `src/` 顶层会漏掉 `src/deep/…`，那正是"改了判据却没重建"的常见形状。

**仍然没做完（记在这里，别以为已闭）**：`dist` 的**内容指纹**不在信封 `stamps` 里（`stamps` 只覆盖语料与
实现源码）。也就是说现在能保证"用的是当前代码"，但报告里没有一行写着"生成这份报告用的是哪个生成器版本"。
把生成器指纹纳入 provenance 属 #6.5（`commit` / `srcSha` / `corpusSha` / `scorerSha` / `deps` / `dirty`）。
