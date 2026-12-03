<!-- SPDX-License-Identifier: Apache-2.0 -->

# ISSUES —— 只记**未决**的事

修好的、裁决过的、测过的都不留在这里：证据在提交里，`git log --grep='I-14' -p -- ISSUES.md`
会把当时的账连同代码一起翻出来。这里只有未决条目——没裁决的语义、暂不改代码的观察、
以及约束以后工作的实测结论。

代码注释与测试里出现的 `I-xx` 可能指一条已经不在这里的账：那只是编号，含义按上面的命令找回。
判据（证据仓 `@isdk/nobj-paper` 的 `criteria/`）**不引**这里的编号——`validateCorpus()` 拒绝，
判据只引 `examples/`、`criteria/OPEN-QUESTIONS.md` 的裁决与用例 id。

编号不复用：新条目取历史里出现过的最大编号 +1（`git log -S 'I-<n>' -- ISSUES.md` 查得回旧号用没用过）。

## I-8（2026-11-08 实测，来自写侧基准）`---` 文档起始行使无 schema 推断放弃

`---\ncapital: Berlin` → 返回字符串。模型模仿 YAML 输出时经常带 `---`。
需要裁决：`---`/`...` 在 NObj 里是噪声（跳过）还是语法（文档分隔）。倾向 `full` 档跳过、core 档保持原样。

**JSON 通道已解（2026-12-02，`locate` 开关）**：`@isdk/json-repair@0.2.0` 的 locate 能力默认启用
（`full` 开、`core-0.1` 关，可关），并把闸门从「文本本身是括号包裹」放宽为
「去掉首尾杂乱行后的**文档体**是括号包裹」。`---\n{capital: Berlin}\n...` → `{capital:"Berlin"}`，
被丢掉的 `---`/`...` 经 `onDiagnostic`（code `json_text_dropped`）上报——跳过得看得见（D13 对每个容错开关的要求）。
闸门只认「文档体」不认「含有括号」，所以 `note: see {foo} here` 这类行文本不会被拽进 JSON 通道。
**已知缺口（无回归，但与 locate 的应有能力相比窄一档）**：判定按整行做，所以**同一行**里的包装进不来：
`{"capital":"Berlin"} Hope this helps` → `{}`，`Here you go: {"capital": "Berlin"}` → `{"Here you go":"capital\": \"Berlin"}`（垃圾）。
要放宽就得不猜「括号前的文本是键还是散文」——那是 I-11 的边界问题，不是闸门问题，先不动。

**行通道未决**。2026-12-02 实测（`full`，`locate` 已默认开）：

| 输入 | 结果 |
| --- | --- |
| `---\ncapital: Berlin`（schema `{}`） | 返回原文（推断被一条 `---` 废掉，原症状仍在） |
| `---\ncapital: Berlin`（声明了 `capital`） | `{capital:"Berlin"}` —— 本来就是对的，账本原先写得比实际窄 |
| `note x\n...\nmore x` | `{}`：`...` 不被认成任何东西 |
| `Sure!\ncapital: Berlin\nHope this helps` | `capital="Berlin\nHope this helps"`（散文并进值，与 I-11 同机制） |

机制不是「少了条 `---` 特例」：结构由 `parseObject` 的**键位定位表**决定（先全量扫出所有键在哪行，
再按行号切块递归），**非键行没有身份**——不是 token 也不是 node，只是「落在某块里的续行」。
于是噪声只有三种归宿：落在第一个键之前 → 丢（`---` 在文档起始「能用」就是这个原因，不是因为它被认出来了）；
命中 `isHorizontalRule`(`src/nobj-parse.ts`) → **块结束**（后半截内容被丢，`note: a\n---\nmore` → `more` 没了）；
其余 → 并进上一个值。I-8 / I-11 / 「散文污染无一般规则」（判据侧 `cjk-f-010` 只钉了一种形状）是同一个机制的三种症状。
`isHorizontalRule` 认 `---` `***` `___` `- - -`，**跨档位无条件生效**——core 今天并不字面量，
这与 D9/D12/D13「markdown 噪音只在 full 清」矛盾，所以「core 保持原样」要先说清指哪个原样。

候选修法：在扫描阶段给每行一次**统一分类**（doc-marker / rule / key / continuation / prose），
一次分类、两条通道共用，profile 只决定宽严；等于把「定位器」升格成语法本身。比加开关大，但一次收掉三个症状。
判据侧目前没有 `---`/`...` 用例（`validateCorpus()` 管不到未裁决的语义），裁决要先立在那里，再改实现。
`full` 的行为面因 locate 变宽，`@isdk/nobj-paper` 的一致性报告需重跑（core 不受影响）。

## I-11（2026-11-08 实测）未声明的 `key:` 行被**吞进上一个值**（值无边界）

当时的复现脚本 `dbg9.ts` 已删除；该边界现由 `test/nobj-tolerance.test.ts` 固定（declared-only vs any-field-line 两种边界规则）：

| 输入 | 输出 |
| --- | --- |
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

**2026-12-02 补**：救它的开关已经有了——`options.boundaries: 'any-field-line'` 让任何 `key: value` 形状的行都
终止上一个值（`test/nobj-tolerance.test.ts` 钉住两种边界）。**默认仍是"不认识的行都是续行"**，
所以未决的是**默认值该不该改**，不是"有没有办法"。`bench/tolerance/ladder.mts` 把这档标成
"measured, but NOT production"：它进过 ladder 的档位表，因此它的效应被量过，但没进产线语义。

**负责人裁决（2026-11-08）：nobj 应当按 schema 声明的类型来**——类型保护本身已验证有效
（`type:'string'` 下 `yes→"yes"`、`0644→"0644"`、`null→"null"`、`N/A→"N/A"`、`119→"119"`，
整块 ``` 包裹也保持，见 `test/nobj-model-output.test.ts`）。剩下的 wrong 全是 I-11 的边界问题，不是类型问题。

## I-26（待裁决；2026-12-02 重测过）伪 JSON / 围栏通道**绕过** NObj 的值层；`coerceTypes` 也救不了声明为 string 的数字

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

**2026-12-02 重测**（`bench/model-write/probes/json-channel-coercion.mts bench/model-write/out/writer-1b.jsonl`，同一份记录）：

```
mapped today (keyMatching, aggressive)   exact 280/640 | type-damaged 8 | invented keys 56
+ coerceTypes:false                      exact 272/640 | type-damaged 8 | invented keys 56
+ coerceTypes:true                       exact 280/640 | type-damaged 8 | invented keys 56
+ additionalProperties:remove            exact 280/640 | type-damaged 8 | invented keys 0
+ keyMatching:false                      exact 208/640 | type-damaged 0 | invented keys 48
```

三条变化与一条更正：精确字段数从 272 涨到 280（键语法收口的功劳），**`type-damaged` 仍是 8**（值层绕过没修），
`additionalProperties: 'remove'` 仍能把造出的键 56→0 且不损失精确字段——**当年那条映射提案至今没实现**。

更正一处：当年写的 `coerceTypes:false / true 与默认完全相同` 不复现——现在映射里打开 `coerceTypes`
多拿回 8 个精确字段（272→280）。它是否修掉 `type-damaged` 是另一问，先记录这个差异，别照旧表做判断。

提案（等你裁决）：JSON 通道拿到结果后**同样过一遍 `adjustResolvedNObjValue`**（值层统一），并把 `additionalProperties: false → additionalProperties: 'remove'` 加入映射（实测造出的键 56 → 0，精确字段数不变）。`coerceTypes` 是否映射需要先在 json-repair 侧确认语义（当前它对"声明 string 的 JSON 数字"不做转换）。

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

**本轮已收口**（不改语义）：新增探针 `kn-casefold-probe-021`（`profile: 'core-0.1'`，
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

## I-38（未决）同级缩进不等宽 / 制表符混用时，core-0.1 上两套实现给出**三种相反结果**，参考实现**静默丢字段**（截至 2026-11-29，aa383df 起实测）

**怎么发现的**：外部提问"一个字段缩进 2 空格、另一个 3 空格、还有一个 4 空格，算同一层吗？空格和 tab 混用呢？"。
先查 spec：`natural-language-object.cn.md` 只写"嵌套对象通过缩进来定义"，**从未定义缩进单位**，也没写同级必须等宽；
§缩进敏感性 里"深层嵌套时易出现制表符与空格混用问题"是**风险清单**，不是裁决。于是补语料、再测实现、再测模型。

**语料**：`packages/nobj-conformance/cases/90-indentation.json`（1 条判分对照 + 5 条探针，全部 core-0.1，两实现都跑）。

**实测**（`conformance/REPORT.json` 的 `Open disagreements`）：

- 兄弟比前一个深一格（`Outer:` / `A`@2 空格 / `B`@3 空格）：`nobj-ref` = `{"Outer":{"A":1}}`——**B 整个消失，不报错、无 diagnostic**；
  `nobj-py` = `{"Outer":{"A":1,"B":2}}`（当同级）。
- 兄弟比父更浅（`A`@4 / `B`@2）：`nobj-ref` 同样丢 B；`nobj-py` 当同级。
- 同级一个用 2 空格、一个用 tab：`nobj-ref` 丢 B；`nobj-py` = `{"Outer":{"A":1},"B":"2"}`——**B 跑到顶层，且整数变成字符串**。
- 两级都用 tab：`nobj-ref` = `{"Outer":{"A":1,"B":2}}`（正常）；`nobj-py` = `{"A":"1","B":"2"}`——**父对象丢掉**，整数变字符串。

根因是实现层的计数口径不同：JS `src/nobj-parse.ts` 取 `match[1].length`（**tab 记 1 个字符**），
Python `py/nobj_core.py` 取 `len(s) - len(s.lstrip(" "))`（**tab 记 0**，因为它只剥空格）。
同一份 spec 因此在一个实现里"更深"、在另一个里"更浅"。

**模型侧**（读侧 `bench/model-read/out/ragged-en-1b.jsonl`、`ragged-zh-1b.jsonl`、`ragged-en-2b.jsonl`、`ragged-zh-2b.jsonl`；
写侧复制探针 `bench/model-write/out/indentcopy-1b.jsonl`、`indentcopy-2b.jsonl`）：

- **模型读参差缩进几乎无感**：英文 1B 五个臂（基准 / tab / 逐级变宽 / 逐级变窄 / 同级 tab-空格混用）**全部 88.9%**，
  其余档位差距 ≤5 pp 且多数不显著。
- **模型会忠实地把参差复制下来**：`rup` 臂在 1B **4/4 逐字复制成功**，可参考 reader 只认回 **3/6** 字段；
  `flat`（全部贴左）4/4 逐字成功、认回 **4/6**。也就是说**逐字复制正确 ≠ 数据完整**，损失发生在 reader 一侧。
- **模型会主动抹平制表符**：`tab` 臂里两级 tab 被写成一级（行首空白从 [1,2] 变成 [1,1]）；`mix` 臂只有 1B 1/4、2B 0/4 逐字成功，
  模型倾向于把混用"整理"成一种。

**待裁决**（改哪边都会改变另一实现的结果，所以先写裁决再动实现）：

- **路 A**：定义缩进单位并要求同级等宽——不等宽时 reader 必须产生**可报告状态**（现在的静默丢字段变显式）。
- **路 B**：明文宽容——不等宽即同级（取最近层或最小层）。代价：与 YAML 不一致，且"子比父浅"那种文档会毁掉真正的嵌套。
- **路 C**：core-0.1 明文**禁止** tab 缩进（照 YAML），只允许空格；`full` 档把 tab 宽容作为可选行为。

裁决前，这四条探针在报告里显示为 **open disagreement**，不计入 divergence。

## I-40（已钉住、已重测；留一个未裁决的设计问题）依赖的**默认开关**会渗进 ladder 的档位含义：0.2.0 把“在散文里定位 JSON”变成默认（截至 2026-12-01）

**怎么发现的**：发布 0.2.0 之后跑 `bench/tolerance/ladder.test.mts`，`brackets the NObj ladder ...` 那条红了——
L7（`channel: 'repair'`，note 写的是 "a general repair tool handed the raw bytes"）现在能读围栏里的 JSON。
探针显示 NObj 自己的 R5/R6 也在渗：

- `'{ Capital: Berlin } sure, and then: { Capital: Paris }'` 在 `profile: 'full'` 下给出 `Capital: Paris`——
  库的片段排名挑了后一个片段，**不是** NObj 被交给的那一段；
- `{ Country: France, Note: None }`（`Note` 未声明类型）给出 `Note: null`，而 NObj 的规范是
  “契约没指名类型的值按字面取文本”。

**为什么算缺陷**：ladder 的每一档是“生产者只需要遵守这些”的**契约声明**，档位含义只能由 NObj 的开关决定。
依赖的默认值决定的事若进了表，就等于宣告了一条没人申请过的容差；而 0.2.0 自己的 changelog 把
`locate`/`wrapArrays` 标成 BREAKING，说明“升级不改语义”这个假设不成立（`I-22` 是同一事故的测量版本，
`I-39` 是它的出处版本问题）。

**钉住了什么**：

- `src/options.ts` 的 `REPAIR_BASE` 把 NObj 依赖的依赖开关**写出来**：`literals:false`、
  `wrapArrays:true`、`dangling:true`、`escapes:'json'`（2026-12-02 之前是 `json5`，被 I-41 改了）、
  `unescapedQuotes:'keep'`、`comments:false`，以及 locate 开了之后才有意义的 `onMultiple:'best'` 与
  `onDiscard:'report'`。
  类型取它与依赖 `RepairOptions` 的交集：依赖改名/删开关就编译不过，而不是静默回到它的默认值。
  其中 `wrapArrays` 与 `escapes` 是**有意接受**的新行为（声明列表下的单个对象成一项；值里的 `\n`
  按换行读），因此 `test/nobj-json-repair-options.test.ts` 把这两条按行为钉住。
- `bench/tolerance/ladder.mts` 的 `REPAIR_BRACKET` 记下 bracket 是**哪个库的哪个版本**（`@isdk/json-repair@0.2.0`）。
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

**已重测（2026-12-01 晚）**：12 份 ladder 报告按 `0.2.0+5dd9e86` 重新 derive，模型字节不变。结果干净：
NObj 自己的六档 L1–L6 **逐字段未变**（`paper/tables/ladder*.md` 与旧表逐字相同），只有括号档动了——
在两个带花括号的输出组上从 0.0 升到 81.3，另六组仍是 0.0（那些字节里没有花括号可找）。
所以 0.2.0 的改动对本文主张没有影响，对“括号那一行是什么意思”有：**论文 §4/§5.5 与 ladder 表注已改成
按 release 说话**（表注现在直接印 `@isdk/json-repair@0.2.0+5dd9e86`）。

**留给裁决的一件事**（已被上面的裁决接管）：要不要把“在散文/围栏里定位 JSON + 多片段按 schema 打分排序”当成 ladder 的
**新档**来测。测了就是一条新数字（并且要按 C2 的规矩说明它不是 NObj 的容差）；不测就维持现状：
`locate:false` 明写，并在 §4 与表注里说明这件事被排除在外。不要把两种语义塑在同一档里。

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
