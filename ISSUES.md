<!-- SPDX-License-Identifier: Apache-2.0 -->

# ISSUES —— 只记**未决**的事

修好的、裁决过的、测过的都不留在这里：证据在提交里，`git log --grep='I-14' -p -- ISSUES.md`
会把当时的账连同代码一起翻出来。这里只有未决条目——没裁决的语义、暂不改代码的观察、
以及约束以后工作的实测结论。

代码注释与测试里出现的 `I-xx` 可能指一条已经不在这里的账：那只是编号，含义按上面的命令找回。
判据（证据仓 `@isdk/nobj-paper` 的 `criteria/`）**不引**这里的编号——`validateCorpus()` 拒绝，
判据只引 `examples/`、`criteria/OPEN-QUESTIONS.md` 的裁决与用例 id。

编号不复用：新条目取历史里出现过的最大编号 +1（`git log -S 'I-<n>' -- ISSUES.md` 查得回旧号用没用过）。

## I-44（未决，2026-12-05 实测）未声明键在两条通道**都被丢**，但报的形状不同：`dropped_key` 还是 `json_text_dropped`

契约写 `additionalProperties: false`，同一个意图的两条通道（`profile: 'full'`）：

| 输入 | 值 | 诊断 |
| --- | --- | --- |
| `A: x` / `B: y` | `{"A":"x"}` | `dropped_key { key: 'B', line: 2 }` |
| `{ "A": "x", "B": "y" }` | `{"A":"x"}` | `json_text_dropped { text: '"B": "y"' }` |

**值一致**（两边都丢），代价的**形状不一致**：行通道给出键名与行号，伪 JSON 通道只给出被丢的文本——
那条是依赖 `RepairResult.discarded` 里的条目，NObj 原样转发（`src/nobj-parse.ts` 里的 `repairJson()`）。
只按 `dropped_key` 过滤的消费方，在伪 JSON 读法下什么都看不到。影响面在证据仓量过：
`bench/model-write/README.md` 的 P5 表，`additionalProperties:false` 把造出的键从 62 压到 0。

**未决的是形状**：伪 JSON 通道丢未声明键要不要也记成 `dropped_key`（键名 + 位置），还是“这段文本被丢了”
就是它的记录。归一要在依赖给的文本里认回键名；不归一则保住 D13 的底线（丢了必有记录），但同一个契约
违规有两个名字。依赖侧自己另有未声明键的诊断名，NObj 不转发——**转发哪几条、翻到什么形状**是同一件事
的另一半（与 D14“同一字节不得两个通道两个读法”相邻：现在是同一个丢法、两个记法）。

## I-40（已钉住、已重测；留一个未裁决的设计问题）依赖的**默认开关**会渗进 ladder 的档位含义：括号必须钉住那一次发布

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
