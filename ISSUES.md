<!-- SPDX-License-Identifier: Apache-2.0 -->

# ISSUES —— 只记**未决**的事

修好的、裁决过的、测过的都不留在这里：证据在提交里，`git log --grep='I-14' -p -- ISSUES.md`
会把当时的账连同代码一起翻出来。这里只有未决条目——没裁决的语义、暂不改代码的观察、
以及约束以后工作的实测结论。

代码注释与测试里出现的 `I-xx` 可能指一条已经不在这里的账：那只是编号，含义按上面的命令找回。
判据（证据仓 `@isdk/nobj-paper` 的 `criteria/`）**不引**这里的编号——`validateCorpus()` 拒绝，
判据只引 `examples/`、`criteria/OPEN-QUESTIONS.md` 的裁决与用例 id。

编号不复用：新条目取历史里出现过的最大编号 +1（`git log -S 'I-<n>' -- ISSUES.md` 查得回旧号用没用过）。

## I-40（已钉住、已重测；留一个未裁决的设计问题）依赖的**默认开关**会渗进 ladder 的档位含义：括号必须钉住那一次发布

**怎么发现的**：发布 0.2.0 之后跑 `bench/tolerance/ladder.test.mts`，`brackets the NObj ladder ...` 那条红了——
L7（`channel: 'repair'`，note 写的是 "a general repair tool handed the raw bytes"）现在能读围栏里的 JSON。
探针显示 NObj 自己的 R5/R6 也在渗：

- `'{ Capital: Berlin } sure, and then: { Capital: Paris }'` 在 `profile: 'full'` 下给出 `Capital: Paris`——
  库的片段排名挑了后一个片段，**不是** NObj 被交给的那一段；
- `{ Country: France, Note: None }`（`Note` 未声明类型）给出 `Note: null`。
  **这句的归因当时写错了（2026-12-05 复核）**：行通道对同一条字节也给 `null` ——
  `src/nobj-parse.ts` 在无类型属性上按 D5 推断 `None`/`nil`/`True`。所以「契约没指名类型就取文本」
  只在 `core-0.1` 成立；`full` 上两条通道都在推断，只是一条吃库的 `literals`、一条吃 D5。
  钉 `literals:false` 以后只有伪 JSON 那侧改口取文本，行通道没说 → 症状没消，只是换了方向。账开在 I-45，
  已由裁决 D22（2026-12-05）关：两条通道都只认字节里 JSON 自己写的类型，其余取文本。

**为什么算缺陷**：ladder 的每一档是“生产者只需要遵守这些”的**契约声明**，档位含义只能由 NObj 的开关决定。
依赖的默认值决定的事若进了表，就等于宣告了一条没人申请过的容差；而 0.2.0 自己的 changelog 把
`locate`/`wrapArrays` 标成 BREAKING，说明“升级不改语义”这个假设不成立（`I-22` 是同一事故的测量版本，
`I-39` 是它的出处版本问题）。

**钉住了什么**：

- `src/options.ts` 的 `REPAIR_BASE` 把 NObj 依赖的依赖开关**写出来**：`literals:false`、
  `wrapArrays:true`、`dangling:true`、`escapes:'json'`（2026-12-02 之前是 `json5`，被 I-41 改了）、
  `unescapedQuotes:'keep'`、`comments:false`，以及 locate 开了之后才有意义的 `onMultiple:'best'` 与
  `onDiscard:'report'`。
  2026-12-05 补上 `coerceTypes:true` 与 `additionalProperties:true`：此前 13 个开关里只落了 11 个，这两个是
  **没点名的继承**。值不变，但默认值是升级能挪的东西，没点名就等于没人替它做过决定 —— 正是本条要防的事故。
  类型上写的是它与依赖 `RepairOptions` 的交集，但**交集不是那道保险**（2026-12-05 实测）：库的开关全是可选、
  NObj 自己的 `JsonRepairOptions` 声明着同名必填字段，库改名/删开关时 `tsc` 退出 0，运行时静默回到库默认；
  交集只挡得住“库收窄已写出开关的取值域”（0.3.0 对 `additionalProperties` 就是这么被抓到的）。会响的是
  `LibrarySwitchesAllNamed`：`AssertNever<Exclude<keyof RepairOptions, keyof JsonRepairOptions>>`，
  库里出现这边没点名的开关就编译不过。
  其中 `wrapArrays` 与 `escapes` 是**有意接受**的新行为（声明列表下的单个对象成一项；值里的 `\n`
  按换行读），因此 `test/nobj-json-repair-options.test.ts` 把这两条按行为钉住。
- `bench/tolerance/ladder.mts` 的 `REPAIR_BRACKET` 记下 bracket 是**哪个库的哪个版本**（`REPAIR_BRACKET.pinned`）。
  bracket 故意不传选项（测的就是它自己的默认值），所以版本就是它的含义：`repairBracketIssues()` 进了
  `rungIssues`，装了别的 minor 就拒绝跑仪器。
- `fences` 与 `locate` 的分工从此明确：读围栏只有 R3（`fences: extract`）一档；`fences: 'off'` 时闸门不会
  把围栏文本放进 locate（定位不得推翻调用者关掉的开关，D13）。

**裁决（2026-12-02）：`locate` 从“被排除的依赖默认值”变成 NObj 自己的开关**，`full` 默认开、`core-0.1` 默认关，
可显式关。理由不是“库默认开了”，而是实测：I-8 那一族形状（`---\n{...}\n...`、JSON 后面接一句客气话）
行通道给 `{}`，locate 给对象并把包装上报（`json_text_dropped`）。它同时放宽入口闸门（文档体而非文本本身是括号包裹），
并把 `onMultiple`/`onDiscard` 一并钉住——所以“没人申请过的容差”这条不成立：它是申请过的、可关的、可观察的。

**因此 ladder 那边欠一件事**（证据仓）：`locate` 已是 NObj 的档位语义而不是括号档的第三方行为，
所以它要么进 NObj 自己的档位表（按 C2 说明是哪一档），要么在 §4/表注里改写成“NObj 默认开、可关”。
旧报告里“NObj 六档 L1–L6 逐字段未变”的结论只到 `locate:false` 为止，**不能沿用**。

**2026-12-05 还了一半**：L6 把 `locate:true` 写出来（不再从 `core-0.1` 继承），`rungIssues` 的开关对照表
补进 `locate`/`markers`/`correctKeyIndent`（此前它只比 7 个开关，“L6 就是 production”没人检），§4 与 §5.5
改成按开关说话。**实测：`locate` 开/关在 288 条 ladder 录制回复上改变 0 行**（含 15 条外壳包裹的），
L6 与 `full` 字段召回相等——所以这是表述与自检的债，不是数字的债；但仪器代码变了，表与报告得重新 derive。
还欠的一条：`locate` 在判据里没有裁决条目（`criteria/OPEN-QUESTIONS.md` 搜不到），它的档位语义没有可引用的出处。

**已重测（2026-12-01 晚）**：12 份 ladder 报告按 `0.2.0+5dd9e86` 重新 derive，模型字节不变。结果干净：
NObj 自己的六档 L1–L6 **逐字段未变**（`paper/tables/ladder*.md` 与旧表逐字相同），只有括号档动了——
在两个带花括号的输出组上从 0.0 升到 81.3，另六组仍是 0.0（那些字节里没有花括号可找）。
所以 0.2.0 的改动对本文主张没有影响，对“括号那一行是什么意思”有：**论文 §4/§5.5 与 ladder 表注已改成
按 release 说话**（表注现在直接印 `@isdk/json-repair@0.2.0+5dd9e86`）。

**留给裁决的一件事**（已被上面的裁决接管）：要不要把“在散文/围栏里定位 JSON + 多片段按 schema 打分排序”当成 ladder 的
**新档**来测。测了就是一条新数字（并且要按 C2 的规矩说明它不是 NObj 的容差）；不测就维持现状：
`locate:false` 明写，并在 §4 与表注里说明这件事被排除在外。不要把两种语义塑在同一档里。

**机制有效的证据（2026-12-05）**：树上的依赖换到 `0.3.0` 后，`rungIssues` 直接拒绝采数，直到 `pinned` 与
L7 的 note 重读、12 份 ladder 报告重新 derive。重采结果：模型字节不变，NObj 各档数字**逐字段未变**，
只有括号那一行按新的 release 重算——表里两条“依赖出处不完整”的注记消失。

## I-41（2026-12-01 实测；裁决 D15）`escapes` 钉哪一档都改不了"能不能修"，能改的是**行通道在删字节**

**起点**：owner 问 `REPAIR_BASE.escapes` 该钉 `json5` 还是"最能修 LLM 输出"那一档。答案分两半，第二半才是缺陷。

**实测一：三档不改变能否产出。** 库里反斜杠在 `json5`/`json`/`raw` 下都是**结构性**字符（它保证后面那个字符
留在串里），所以值在哪结束与档位无关。五个破损样本（尾逗号、缺括号、`\d`、`\x41`、未闭合）在三档下**全部**
产出对象，没有一次抛错：`escapes` 不是容差开关，是**内容开关**。所以"最大修复"选不出答案，能选的只有
"哪个读法不改写模型写的字节"。

**实测二：这条轴在本仓语料里几乎不可观测。** `bench/model-read/out/*.jsonl` **8798 条真实模型输出里 0 个反斜杠**；
`bench/model-write/out` 3632 条记录里 263 条沾反斜杠，其中 **81% 是 `\"`(1020) 与 `\\`(921)**——三档对它们要么
一致、要么只有 `raw` 变；剩下 `\ `(397)、`\C`(34)、`\T`(22) 全是退化样本（`fid=false`、`parsed={}`，模型把
prompt 回显出来了），**哪一档都救不回 gold**。这与 P4 那条"转义产出率 0.0 次/条"（本文件 I-16 段）同一件事。

**实测三（这才是缺陷）：同一份字节，三条通道给三种值，而 core 档下 JS 还比 Python 少字节。**
`parsePrimitive` 最后一步无条件 `text.replace(/\\(.)/g, '$1')` —— 它本来只为 `x-sep` 的分隔符转义存在，
却作用在每个字符串值上：

| 输入（core-0.1） | `nobj-ref`（当时） | `nobj-py`（参考实现） |
| --- | --- | --- |
| `note: C:\Users` | `C:Users` | `C:\Users` |
| `note: line1\nline2` | `line1nline2`（**删了反斜杠却没解出换行**） | `line1\nline2` |
| `note: "say \"hi\""` | `say "hi"` | `say \"hi\"` |

语料里只有 `doc-11-xsep-escape` 一条沾反斜杠，所以这个洞没有被钉住。它的性质与 I-25 说的是同一件（走哪条
通道决定值），只是发生在**值层**；core 档下它还直接违反 I-21 的"最小实现可复现"。

**裁决 D15（判据侧 `OPEN-QUESTIONS.md D15`）**：反斜杠是内容；只有被一对外层引号包裹的值解**严格 JSON 定义**
的转义（`\" \\ \/ \b \f \n \r \t \uXXXX`）；JSON 不定义的（`\d`、`\C`、`\q`、`\x41`、`\alpha`）不解；
为切分而加的保护反斜杠在**切分处**消失（`L: a\;b;c` → `['a;b','c']`），其余照旧。

**落点**：`REPAIR_BASE.escapes` 从 `json5` 改 `json`（唯一与行通道同一条规则的档位：`'raw'` 会把 `"a\nb"`
退回两个字符、`"print(\"hi\")"` 留 `\"`，而同样字节若是合法 JSON 走 `JSON.parse` 就解码——同一转义两个意思）；
行通道的全局 unescape 删掉，改成 quoted 值走 `decodeJsonEscapes()`、切分后走 `unescapeSeparators()`；
`nobj_core.py` 加 `decode_json_escapes()`；语料 `cases/95-escapes.json` 10 条（core 6 条钉两实现必须同值，
full 4 条钉伪 JSON 通道与切分处）。钉行为的测试：`test/nobj-parse.escape.test.ts`、
`test/nobj-json-repair-options.test.ts`。

**代价**：`"C:\temp"` 仍读成 `C:`+制表符（`"C:\\temp"` 才是路径，没有哪个档能分辨），`"\x41"` 不再解成 `A`。
**测过的后果**：ladder 的 12 份输入字节里反斜杠 **0 个**（`bench/model-write/out/cd-*.jsonl` 与 `writer-1b/2b.jsonl`
逐字段扫过），模型读侧 8798 条也是 0 —— 所以数字不会动，动的只有 stamp；表与报告必须在干净树上重新 derive
（未提交时闸门直接 `REFUSED (not citable)`），紧跟着就是一个重新 derive 的提交。

**留给裁决的两件事**：

- 行通道要不要也把未定义转义**报出来**：伪 JSON 通道有依赖的 `invalid-escape`，行通道现在沉默（D6 只保证
  不抛错）。不报的话，同一条字节走哪条通道决定你**知不知道**它里有未定义转义。
- ladder 的 L7 括号档按库默认跑（`json5`），与 NObj 钉的 `json` 差一条规则：括号那一行与 NObj 各档在**沾
  反斜杠的字节上不可比**（现在没有这样的字节，所以表看起来齐平）。该不该写进 L7 的 note，在重新 derive 那个
  提交里定。

## I-45（2026-12-05 实测；裁决 D22 已关：声明了键、没声明类型的属性，默认是文本）两条通道对同一条字节给两个值

**怎么复现**（改动前）：`profile:'full'`，其余开关默认，schema `{ type:'object', properties:{ V:{} } }`（`V` 声明了键，
没声明类型）。

| 输入字节 | 走哪条通道 | 实际输出 |
| --- | --- | --- |
| `V: None` | 行通道 | `{ V: null }` |
| `{ "V": None }` | 伪 JSON 通道 | `{ V: "None" }` |
| `V: True` / `V: FALSE` / `V: nil` | 行通道 | `true` / `false` / `null` |
| `{ "V": True }` / `{ "V": FALSE }` / `{ "V": nil }` | 伪 JSON 通道 | `"True"` / `"FALSE"` / `"nil"` |
| `V: null`、`V: 42`、`V: undefined` | 两条 | 一致（`null` / `42` / `"undefined"`） |

**为什么算缺陷**：同一个声明字段，走哪条通道决定它的值 —— 与 I-25（通道决定形状）、I-41（通道决定转义）、
I-44（通道决定未声明键怎么报）同一族。I-40 钉 `literals:false` 只动了伪 JSON 那一侧，行通道里 D5 的无类型
推断照旧，分裂就从“库渗进来的”变成“一侧推断、一侧取文本”。

**裁决（D22，2026-12-05，`../nobj-paper/criteria/OPEN-QUESTIONS.md`）**：默认是文本，换类型只能来自一个闭集，
两条通道读同一个闭集 —— JSON 自己的 `null` / `true` / `false`（严格小写）加十进制
`-?\d+(\.\d+)?([eE][+-]?\d+)?`。需要词典的一律不算类型（`None`/`nil`/`undefined`/`yes`/`是`/`TRUE`），那张词表
只在声明 `type: boolean` 时生效（D4）；数字只认写法不认 JS 的 `Number()`：`0644`→`644`（前导零是一种写法，
不是八进制主张），`0x10`/`Infinity`/`NaN`/`1_000` 取文本。只管值层：D5 的结构推断（`{}` 下整块 → 对象/数组）
不动。两个候选（`any`、纯 `string`）的理由与否决写在裁决里，不重复。

**落点**：`src/nobj-parse.ts` 导出 `UNTYPED_BASE_LITERALS`、`UNTYPED_NUMBER_PATTERN`、`untypedValueOf()`，行通道的
无类型分支改成读它（原先读词表和 `Number()`）。伪 JSON 通道一行没改 —— 它本来就在这条闭集上，这也是拿它当
参照的原因。`REPAIR_BASE.literals:false` 的注释改口：它表达的就是这条规则，开成 `true` 等于向库要一份 NObj
没有的词典。第二实现 `criteria/py/nobj_core.py` 对无类型本来交回文本，不动。

**语料**：`criteria/cases/96-untyped-base-types.json` 18 条（core 3 条两份实现都要过；full 15 条把行通道与伪 JSON
通道成对钉同值）。TDD 顺序可查：先写用例 → `runner/conformance.test.ts` 7 条红（`None`/`nil`/`yes`/`是`/`TRUE`/
`0x10`/`Infinity`）→ 改实现 → 239 全绿，`nobj-py` 113/113。库里另加
`test/nobj-parse.untyped-base-types.test.ts`（闭集逐项 + 两条通道同值 + 声明 `type: boolean` 仍吃词表 + core 一律文本）。

**代价（已测）**：ladder 与 ablation 是 0：两边的 schema 由 gold 键生成，每个键都写 `{type:'string'}`，
走不到无类型这条路。但**不是全表不动** —— `reader-bracket`（无 schema 那个 reader）有一行动：
`plain|yaml` × `nobj` recall 81.3 → 87.5、wrong 6.3 → 0.0。原因很具体：模型写 `Calling code: +49`，
旧规则 `Number('+49')` 把它变成 49，跟 gold `+49` 不同→ 计入 wrong（静默转类型）；JSON 的数字写法不带
开头的 `+`，所以现在它是文本，那一格与 `nobj_schema`/`regex_line` 打平。重新 derive 在
`@isdk/nobj-paper` 的下一提交里（表与报告是生成物）。

**顺带查出、不归本条**：`parseOneOf` 仍用 `none`/`nil` 去选 `type:'null'` 候选（`src/nobj-parse.ts` 里
`parseOneOf` 开头）。那是在**声明了** null 的候选之间挑结构，不是给无类型值猜类型，D22 不管它；要不要同样
只认 `null`，另案。

## I-46（2026-12-05 实测：`emptyValue` 只管一条通道）同一个空值，一边丢键、一边给空串

**怎么复现**：`profile:'full'`，schema `{ type:'object', properties:{ V:{} } }`。

| `emptyValue` | 行通道 `V:` | 伪 JSON 通道 `{ "V": }` |
| --- | --- | --- |
| `'drop'`（默认） | `{}`（键不见） | `{ V: "" }` |
| `'null'` | `{ V: null }` | `{ V: "" }` |
| `'raw'` | `{ V: "" }` | `{ V: "" }` |
| `'by-type'` | `{}` | `{ V: "" }` |

**为什么算缺陷**：`emptyValue` 是 NObj 的开关，不是档位常量，而伪 JSON 通道当它是空气。契约写“空值丢”，
模型把字段写成 `{ "V": }` 时空值就回来了 —— 与 I-25 / I-41 / I-44 / I-45 同族：通道决定语义。

**方向（未定，先记账）**：库没对应开关（`@isdk/json-repair` 只有 `empty-required` 这条 suspicion），所以要么
NObj 在伪 JSON 结果上补同一条 `emptyValue` 规则（两条通道共用一个后处理），要么给库提开关。前者归 NObj；
改完 ladder 的 L7 括号档要跟着重新 derive（那一档把字节整个交给库）。

## I-47（2026-12-05 实测；已按裁决 D23 修：纠正必须留记录）reader 挑过候选、吞过文本，一声不响

**怎么复现**：`profile:'full'`，`onDiagnostic` 挂着，schema `{ V: { oneOf: […] } }`。

| schema 的候选顺序 | 输入 | 结果 | 诊断（修前） |
| --- | --- | --- | --- |
| `[null, object{a}]` | `V: None` | `{ V: null }` | `[]` |
| `[object{a}, null]` | `V: None` | `{ V: null }` | `[]` |
| `[object{a}, null]` | `V: banana` | `{ V: {} }` ← **凭空造的形状** | `[]` |
| `[null, object{a}]` | `V: banana` | `{ V: null }` | `[]` |
| `{ V: { type:'null' } }` | `V: banana` | `{ V: null }`（文本没了） | `[]` |

**为什么算缺陷**：同一个契约，候选写前写后决定值，而调用方看不出 reader 挑过；`type:'null'` 把模型写的文本
整块丢掉也无处可查。D21 给"转换吃掉的文本"上了 `number_truncated`，D13 的纪律是"看不见就不算实现"——
这两处是同一纪律漏掉的两条路。

**修（D23）**：两条新诊断。

- `candidate_choice { line, alternatives, chosen, why }`，`why` 说依据：`key_lines` / `markers` / `scalar`
  是结构对上；`null_word` / `string_fallback` / `no_candidate` 是没得选。改没改都报（照 `indent_mismatch` 的先例）。
  `line` 是那块文本起头的行，不是上面那行键位。
- `null_from_text { line, text, value: null }`：声明 null 吞掉的文本。空值不算（那是 `emptyValue`）。

**null 词捷径留着**：它是纠错的承重墙——`[object, null]` 下砍掉它，`V: None` 就退成上面那个 `{}`。要的是
flag，不是拆墙。报告也不改变值：要不要因 `no_candidate` 拒整行属契约层。

**落点**：`parseOneOf`（含 `type: []` 那条走同一函数的路）、`parseNode` 的 `type === 'null'`、`parsePrimitive`
（`items: { type:'null' }` 那条路），共用 `reportNullFromText`；类型面 `NObjCandidateChoiceDiagnostic` /
`NObjNullFromTextDiagnostic` 加进 `NObjDiagnostic` union；README 的 `onDiagnostic` 一段把七个 code 列全。

**语料**：`criteria/cases/97-choice-reporting.json` 6 条（`null_word` / `key_lines` / `no_candidate` /
`string_fallback` 四条 `why` + `null_from_text` + 空值不报），全部 `expectedDiagnostics` 逐项钉死。TDD 顺序：
语料先红 5 条 → 实现 → 全绿；库里 `test/nobj-parse.choice-diagnostics.test.ts` 11 条（红 9 条起）。
评分数字不动：ladder/ablation 的 schema 每键单类型，不含 `oneOf`。
