# 解析方向：模型输出 → parser 分析与纠错（`bench/model-write`）

**这里测的是 parser。** 模型写文本，解析侧负责把它变回结构；"如何分析、如何纠错"全部在这个目录里。
（读序列化文本、回答问题是另一个目录：`bench/model-read`。）

## P0 提示措辞实验（原 `multiline-hint-test.ts`；一次性脚本已删，条件与结论完整保留在本节，2026-11-08）

因子：`form`(7 种长值写法) × `mention`(提示里提不提我们的名字) × `example`(只给条款 / 条款+占位内容例子)，
n=8/格，`temperature=0, seed=42, thinking off`，同一输出用**两个 reader** 打分（`schema` = 生产路径，`clean` = 强制边界+值清理）。

fid%（解析后的 Note 完全等于 gold）摘要：

| 条件 | 1B schema reader | 2B schema reader |
| --- | --- | --- |
| `oneline` / shape / 只条款 | 38 | **88** |
| `oneline` / shape / +例子 | 0 | 13 |
| `none` / shape / 只条款 | 13 | 63 |
| `quoted` / shape / 只条款 | 0 | **0** |
| 其余 24 格 | 0–13 | 0–25 |

**这一轮先暴露了我自己实验设计的三个坑（比结论更重要，下一轮修）**：

1. `mention=named` 的开场句只说 "as an NObj document"，**把布局描述删掉了** → "0%" 混进了"没给布局说明"。
   下一轮开场句改成三级：`bare`（不描述）/ `shape`（只描述布局）/ `named`（名字 **+** 布局描述），才能单独量出"提我们名字"的效应。
2. 指令句 **"Start your reply with the first name."** 被 1B 字面化成输出 `First name: First name`，
   然后原样回显 `<data>` 块 → 指令文本本身成为输出的污染源。指令措辞必须**抗回声**（不能出现 `词: 词` 形状、不要用会被当键的短语）。
3. **换一种说法就把 2B 从 100% 打到 0%**：`quoted` 条款从上一轮的
   "wrap it in double quotes; a quoted value may continue on the next lines"（2B 100%）
   换成 "put double quotes around it. A quoted value may be broken onto the next lines"（2B 0%）。
   两条语义等价。结论：**提示必须固定版本、逐字记录**，并且**改写敏感性本身要作为因子报告**，
   否则任何"某写法更好"的结论都不成立。

因此当前能站住的只有方向性判断：**≤1B 时提示文本是首要失败通道，写法约定是次要的**；
`oneline`（不许折行）在 2B 上最稳（88），加 worked example 一律变差（88→13）。

# bench/model-write — 写侧 reader 基准

> 读侧基准（`../model-read`）已经证明：模型**读了记录再答题**时，宽容 reader 只能多救回 **0–3 pp**
> （`RESULTS.md` "reader upper bound"）。所以"自然输出 + 宽容读取"这条主张只能在**写侧**检验：
> 模型自由地写，reader 负责把它变成值。

## P1 值里含引号（`long-value-quoting.mts`）：提示版本账本 + 每版测到了什么

提示版本可选：`PROMPT=v3|v5|v6|v7|v7r|v8 npx tsx bench/model-write/long-value-quoting.mts`（默认 v7），版本名写进每一行。
提示全文在 `long-value-quoting.mts` 的 `PROMPT_VERSION` / `FORM_INSTRUCTION` / `SHAPE_LINE` 三处，`DUMP=1` 打印。
**写法（form）是按提示版本定义的**：`v7` 只定义 `dq/flip/indent/oneline/jsonish`，`indent4/indentT/verbatim` 属于
`v8`。以前 `FORMS` 默认跑全部 8 个写法，未定义的写法会拿到**空白写法条款**（= 一个没写规则的对照组）却照常入库；
现在默认只跑该版本定义过的写法，显式要一个未定义的写法会直接报错，`DUMP=1` 还会打印被跳过的写法。
**同一写法换一版措辞能把一格从 97.2 打到 11.1**——所以任何引用数字都必须带 `PROMPT=`。

`n = 12` 条有意义语料（遗产步道站点 + invented 告示句，只能逐字抄）× 3 个引号类别（只含 `'` / 只含 `"` / 两者都含）× 4 种写法 = 144 次调用/模型。
写法 `dq`=双引号+转义、`flip`=按内容换引号种类（禁转义）、`indent`=冒号后空、下一行缩进两格、`oneline`=同行不加引号。
评分在**解析后的值**上算（`full` 默认），`RESCORE=<file> npx tsx bench/model-write/long-value-quoting.mts` 只重算指标不重跑模型，`DUMP=1` 打印提示词。

| 版本 | 提示做了什么 | 1B fid | 2B fid（dq / flip / indent / oneline） | 这一版实际测到了什么 |
| --- | --- | --- | --- | --- |
| v1 | 数据用 `sq-0` 这类条件标签 + 提示里有 `NAME: VALUE` | — | — | **作废**：模型抄提示片段，测的是抄写 |
| v2 | 加了 `<record>` 包裹、gold 用 `«»`、加占位示例 | 全 0 | 97.2 / 97.2 / 91.7 / 36.1 | `</record>` 被吞进值 **74.3%**；`«»` 被抄 **61.1%**；占位示例被抄 **19–39%** |
| v3 | 去掉一切装饰、只有一个字段，但**没有写出输出形状** | 0 / 38.9 / 2.8 / 0 | 0 / 0 / 50.0 / 8.3（`missing` dq 97.2、flip 100） | 形状不明 → 模型只写值不写字段名 |
| v4 | 形状写在指令句里（`Shape of that line: Notice text: "<...>"`） | 全 0 | — | 指令句被**整句抄进输出**（100%），含 `<the notice>` 占位符 |
| v5 | 平铺直叙：先给要抄的句子，再单独一行给形状 `Notice text: <the notice>`，写法单独一句 | 0 / 0 / 0 / 0（模板回显 100%） | 27.8 / 8.3 / **97.2** / **97.2** | 见下：dq/flip 的塌陷是 **reader 缺陷 I-23**，不是模型不遵从 |
| v7r | v7 的两块**前后调换**（形状先、数据后）——纯顺序对照 | 0.0（indent） | indent 97.2，但 oneline 38.9、jsonish 5.6 | 顺序单独就能差 94 pp |
| v8 | 逐字模板：直接把目标行给出，要求照抄（reader 天花板对照） | 22.2 / 80.6 / 61.1 | 三臂全 **100.0** | 2B 证明 reader 无损，损失全在遵从度；1B 连照抄都会抹掉标签引号 |
| v7 | 数据放最前、形状单独一行、形状就是后训练常见写法；新增 `jsonish` 臂（`"Notice text": "<...>"`） | **91.7**（indent）；dq/flip/oneline 0、jsonish 11.1（转义 63 次/条） | dq 88.9 / flip 88.9 / indent 88.9 / oneline **100.0** / jsonish **100.0** | 措辞按你的方向改完，1B 终于有可用信号；转义类写法对 1B 仍是灾难 |
| v6 | 形状行里把引号画在**值**外面：`Notice text: "<the notice>"` / `Notice text: '<the notice>'` | 0 / 0 / 5.6 / 0 | 72.2 / 41.7 / 11.1 / 77.8 | 引号只圈值的说法确实让 dq 从 27.8 升到 72.2；但同一轮 indent 从 97.2 掉到 11.1（模型把提示里的 `Copy this notice word for word:` 抄进值） |

v5 的 2B 明细：`indent`/`oneline` 都是 fid 97.2、`missing` 0；`dq` `missing` 72.2、转义 2.06 次/条；`flip` `missing` 88.9。
原因不是模型没写引号，而是它把**整行**包进一对引号：

```
"Notice text: \"The volunteers rebuilt the blacksmith's forge behind the mill.\""
```

NObj 对这种整行引号的字段行返回 `{}`（一个字段都没有）——**I-23**。
**裁决（2026-11-09）：这不是 reader 缺陷。** 引号内的内容就是字符串，reader 不能把引号里的东西
换成别的类型（"顾头不顾腚"）。修的是提示词：v7 用后训练常见形状 + 数据放最前，
2B oneline/jsonish 100.0、1B indent 91.7，这种形状基本不再出现。
Python core 原先会把 `"Notice text: value"` 认成键（值里还留孤立引号），已按裁决修成"整行引号不是字段行"，
`tol-007` 转为判定用例。曾提出的 reader 容忍（现 `probes/whole-line-quote-rule.mts`，+47% 相对）**不实现**，探针留着做证据。同一条输出里只要出现整行引号，该字段必丢：
2B v5 **56/144 行**、1B v3 **26/144 行**是这个形状。1B 侧 v5 全灭是模板回显（`<the notice>` 被抄），
1B 只有在 v3 那种"不给形状、只说怎么写"的措辞下才有信号（`flip` 38.9）。

**账本结论（写下来防自己再犯）**：提示版本必须钉住并进日志行；换措辞就是换实验。
`<record>`、`«»`、worked example 都不是前面实验的产物，是我自己加的装饰，三条都产生了可测量的污染。
带空格的显示键名（`Site name` / `Notice text`）是有依据的：读侧键名实验里显示键 `91.4` 高于 snake `85.6`。

## P4 提示结构因子：块顺序 / 缩进单位 / 逐字模板（`PROMPT=` + `FORMS=`，2026-11-09）

一次跑完（每格 n=36：3 引号类 × 12 语料）：

```
PROMPT=v7  FORMS=indent,indent4,indentT MODEL=MiniCPM5-1B-Q4_K_M OUT=bench/model-write/out/quote-indent-1b.jsonl npx tsx bench/model-write/long-value-quoting.mts
PROMPT=v7r FORMS=indent                 MODEL=MiniCPM5-1B-Q4_K_M OUT=bench/model-write/out/quote-v7r-1b.jsonl    ...
PROMPT=v8  FORMS=oneline,indent,jsonish MODEL=MiniCPM5-1B-Q4_K_M OUT=bench/model-write/out/quote-v8-1b.jsonl     ...
（2B 同三条，把 MODEL 换成 Qwen3.5-2B-Q4_K_M）
```

fid%：

| 因子 | 臂 | 1B | 2B |
| --- | --- | --- | --- |
| 缩进单位（`Notice text:` 换行后续写） | 2 空格 | **91.7** | 86.1 |
| | 4 空格 | 50.0 | 63.9 |
| | tab | 55.6 | 63.9 |
| 块顺序（同一 v7 措辞，只换先后） | 数据先→形状后（v7） | **91.7** | 86.1（indent）/ 100.0（oneline、jsonish） |
| | 形状先→数据后（v7r） | **0.0** | 97.2（indent）但 5.6（jsonish）、38.9（oneline） |
| 逐字模板（v8：直接给出目标行，让模型照抄） | oneline | 22.2 | 100.0 |
| | indent | 80.6 | 100.0 |
| | jsonish | 61.1 | 100.0 |

机制（都从 raw 里读出来的，不是猜的）：

- **缩进单位失败=模型复现不出来**：要求 4 空格或 tab 时，模型多半写成**零缩进**（1B 17/36、15/36 字段丢失；2B 36% 丢失），续写标记消失 → 字段没了。两格缩进是两侧都稳的协议默认。
- **块顺序是双向的**：1B 在"形状放最后"才听话（91.7 vs 0.0，它只回显数据、还把冒号写成 `::`）；2B 反过来，形状先面对 indent 更好（97.2），但对 `jsonish` 从 100.0 崩到 5.6。**没有普适顺序，只有 (模型档位 × 写法 × 顺序) 的交互**，单靠顺序就能差出 94 pp。
- **逐字模板给出 reader 的天花板**：2B 三臂全 100.0 —— 只要模型输出与目标一致，reader 对 `"Key": "value"`、引号包裹、`\"` 转义都能精确还原，之前所有损失都是**遵从度**损失。1B 连照抄都不稳（22.2–80.6），且它会把 `"Notice text":` 的标签引号**自己抹掉**写成 `Notice text: "..."`（0/36 逐字匹配）——模型会把形状往自己的后训练习惯归一化，这正是"提示要贴着模型习惯写"的证据。
- **greedy 也不是全确定**：同一措辞同一档位两次跑，35/36 行 raw 完全一致，1 行不同（`both` 类第 11 条），一格能差 ~3 pp（v7 indent@2B：88.9 vs 86.1）。引用数字要带文件与重跑次数，配对比较用 McNemar。

## P5 JSON 通道的类型与多余键（`probes/json-channel-coercion.mts`，2026-11-09，不占 GPU）

```
npx tsx bench/model-write/probes/json-channel-coercion.mts bench/model-write/out/writer-1b.jsonl
```

64 行里 **40 行走 JSON 通道**（```json 围栏或以 `{` 开头）。对同一批 body 只换 json-repair 参数：

| 参数 | 精确字段 | 造出的键 | 备注 |
| --- | --- | --- | --- |
| 现在的映射（`keyMatching:true, aggressive`） | 272/640 | 56 | |
| `keyMatching:false` | 208/640 | 48 | **I-24 映射在此语料 +64 精确字段（+23%）** |
| `additionalProperties:'remove'` | 272/640 | **0** | 精确数不变、造键清零 → 该映射可加 |
| `coerceTypes:false` / `true` | 272/640 | 56 | 与默认完全相同 |

两条待裁决结论（ISSUES I-26）：JSON 通道 `return await jsonRepair(...)` **绕过值层**（`emptyValue`/`skipDirectives`/类型解释都不生效）；
模型写 `"Population in millions": 12` 而 schema 声明 `string` 时返回**数字 12**，`coerceTypes` 也拦不住（它不做 number→string）。
同一值走行解析通道则保持文本 `"12"` —— 走哪条通道决定类型，这恰好打在 NObj "schema 定类型、拒绝静默转型"的卖点上。

## P3 开关消融（`probes/reader-option-ablation.mts`）：先记录依赖身份，否则结论会被依赖修复翻掉

```
npx tsx bench/model-write/probes/reader-option-ablation.mts bench/model-write/out/writer-1b.jsonl
```

同一批 64 行模型输出、同一个评分器（`field-score.mts` 是唯一实现），每次只改一个开关。输出头部打印
`dependency: @isdk/json-repair <版本> + entry mtime`，因为**这张表曾经被依赖 bug 完全翻错**：

| 变体 | 8 格 recall 合计 | vs full 默认 |
| --- | --- | --- |
| full（生产默认） | **525** | — |
| `pseudoJson: off` | 525 | 0 |
| `fences: off` | 506.3 | **−18.7** |
| `emphasis: keep` | 525 | 0 |
| `keyNames: literal` | 525 | 0 |
| `boundaries: any-field-line` | 550 | +25.0 |
| `core-0.1`（全部容错关） | 506.3 | −18.7 |

（旧表 `full=387.5`、`fences:off=+118.8` 是**作废数字**：那是 `json-repair` 不支持带空格键名时的测量结果。
修好之后围栏+修复路径反而比关掉围栏高 18.7。单行引号 JSON `{"Capital": "Berlin", "Official language": "Italian"}`
现在也解析正确；不带引号的 `{ Capital: Berlin, Official language: Italian }` 仍会把后半截并进值里。）

当时的复现脚本 `i22-repro.ts` 已删（它是一次性定位用）。留意的两条事实：`extractCodeBlock` 返回的是**装箱 String**
带 `.lang`，把它原样传给 `jsonRepair` 与传原始字符串结果相同 → 参数不是问题；真正翻错结论的是依赖版本，
所以现在 `probes/reader-option-ablation.mts` 每次都在头部打印依赖身份。

## P2 四个开关的写侧收益（`report.mts out/writer-1b.jsonl`，8 格合计）

`nobj_schema` 默认 387.5 / 错误值 68.9 → 加 `boundaries: 'any-field-line'` 后 **412.5 / 43.9**（16 条吞并全消、25 个字段恢复；碎片 176 → 224）。
`line_clean`（额外清 JSON 残渣）569.0 / 0.0 —— 剩余差距是残渣清理，不是边界。

## 0. 一句话结论（第一轮，MiniCPM5-1B，8 任务 × 4 写臂 × 2 语料 = 512 字段）

**有没有 schema 是写侧最大的单一杠杆**（recall%，同一批模型输出，只换 reader）：

| 模型输出 | `json_strict` | `json_repair` | `yaml` | `nobj`（无 schema） | **`nobj_schema`** | `regex_line` |
| --- | --- | --- | --- | --- | --- | --- |
| freeform / plain | 0（失败） | 0（失败） | 93.8 | **0（拒绝）** | **100.0** | 100.0 |
| freeform / hazard | 0 | 0 | 0（失败） | 0 | 75.0（wrong 6.3） | 81.3 |
| nobj 臂 / plain | 0 | 0 | 0（失败） | 0 | **75.0** | 81.3 |
| nobj 臂 / hazard | 0 | 0 | 0 | 0 | 0（键全丢，见下） | 0 |
| yaml 臂 / plain | 0 | 0 | 68.8 | 0 | 62.5 | 75.0 |
| json 臂 / plain | **0** | 12.5 | 81.3 | 12.5 | 12.5 | 0 |
| yaml 臂 / hazard | 0 | 0 | 0 | 0 | 43.8（wrong 18.8） | 68.8 |

读法：

1. **`nobj` 无 schema 行全 0 不是缺陷，是语义**（见 `conformance/ISSUES.md` I-7 的裁决）：
   没有契约就没有字段，返回文本是正确行为。生产路径是 `nobj_schema`，它在 freeform/plain 上打满 100.0，
   与最naïve正则并列，说明**显示名键（含空格）在契约声明时完全可用**。
2. 模型的自然输出**系统性打破严格 parser**：` ```france ` 围栏标签、`- key: value` 序列、
   长值换行到下一行、**甚至整批丢掉键名只留值**（hazard/nobj 臂：`finish=stop`，165 字符，键全没了）。
   `json_strict` 在 json 臂上也是 0——模型被后期训练成"输出 JSON"，但它输出的**不是合法 JSON**。
   这正是 NObj 里 ```/伪 JSON fastpath 存在的原因（`src/nobj-parse.ts:67`、`~745`）。
3. 带 schema 后 NObj 仍有缺口：`nobj 臂/plain` 75.0 vs 正则 81.3；hazard 下 wrong 6.3–18.8（`no`/`0644` 污染）。
   这些是**可修的容忍度缺口**，不是语义问题。

## 0.1 别名修复（I-10）的实测影响（同一批 64 行模型输出，只重跑评分）

| 模型输出 | 修复前 | 修复后 | 变化 |
| --- | --- | --- | --- |
| yaml 臂 / hazard | 43.8（miss 37.5，extra 8） | **50.0**（miss 31.3，**extra 0**） | 键绑定修好，不再产出伪键 |
| freeform / plain | 100.0 | 100.0 | 本来就对 |
| freeform / hazard | 75.0 | 75.0 | 损失在值层，不在键名层 |
| nobj 臂 / plain | 75.0 | 75.0 | 同上 |
| nobj 臂 / hazard | 0.0 | 0.0 | F5 键名整体塌缩（按裁决不做按序定位） |
| json 臂 / plain | 12.5 | 12.5 | 被 **I-12** 挡住：JSON 里含空格的键被错切 |

诚实结论：**键名归一化修的是"绑定"通道**（`extra` 归零、`miss` 下降），
它**不**修值层损坏。写侧剩下的损失集中在 I-12（JSON 空格键）与 F5（结构塌缩）。
单元层证据在 `test/nobj-parse.keyname.test.ts`：canonical 行不再被吞进上一个值（`353 passed`）。

## 1. 任务设计

- 输入固定：一条 CS 档案（值故意反常识，France 的首都 = Berlin），臂之间只有**指令**不同。
  反常识值保证模型必须**抄写**而不是回忆，gold 值因此精确可知，**不需要 judge**。
- 写臂（`writer-tasks.mts`）：`json` / `yaml` / `nobj` / `freeform`（"用什么排版都行"）。
- 语料（`corpus`）：
  - `plain`：普通值。
  - `hazard`：把若干槽位换成会被静默改写的标量（`0644`、`null`、`yes`、`no`、`119`、`N/A`）。
    gold 仍是**字面文本**，所以 `no → false`、`0644 → 420/644` 记为 **wrong（污染）**，不是解析失败。
    这一列区分"解析得更多"和"解析得对"。

## 2. 协议条款

1. **字段身份按输入里出现的标签判定**（`Official language`），不按内部 snake 键。
   模型照抄输入标签却被记成"改名"是冤案；模型真的改名（`Population in millions → population`）
   仍然算字段丢失，那是一条独立的失败通道。`--keyexact=1` 切回字节精确。
2. 匹配同时报 **name-matched recall**（键名对上）与 **byValue%**（值对上但键名被改写），
   后者是"下游还能不能靠位置/值找回"的上界。
3. `recall%` 用**字面相等**（大小写/引号/空白归一），`sem%` 允许 bool/数字等价。
   写侧的契约是"逐字抄写"，所以 headline 用 `recall%`。
4. **必须记录 `finish_reason`**：第一轮 64 行 `content=""` 却没有 error，就是因为没记它
   （MiniCPM5-1B 把 token 全花在 `reasoning_content`，`finish_reason=length`）。
5. **思考开关是协议字段，不是 per-model 小动作**：`chat_template_kwargs:{enable_thinking:false}`
   （+ `reasoning_effort:'none'`），每行记录 `thinking`。提示词里加 `/no_think` **无效**（reasoning 仍 3.7k 字符）。
6. reader 只吃 `raw`，从不重新调用模型：换 reader = 重新评分，不重跑（这条纪律在写侧基准一开始就救了一次）。
7. `--smoke` 只打印提示、**不写文件**；真跑会先打印被覆盖文件的行数与设计（`../lib/jsonl.mts` 的 `describeExisting()`）。
8. **采数前先验出处**（`../../conformance/provenance.ts`）：`src/`、本目录、判据包任何一处有未提交改动，就**拒绝调用模型**
   （`--allow-dirty=dev` 只供本地挖掘，并会在每次输出时声明自己不可引用）。提示文本是生成的代码：哪个臂、由哪段 `src/`
   序列化出来，是自变量。每行同时记 `prov`（GGUF 模型身份）与 `code`（实现 commit、`src/` 指纹、评分代码指纹、判据指纹）。
   `--smoke` 不受闸门约束：打印一条提示不产出可引用的结果。
   **旧数据集没有 `code` 字段**：`out/` 里已提交的 `writer-1b.jsonl` 等都是这条规则之前采的，序列化侧当时的代码状态没记下——
   引用它们时出处只能落到**字节 sha**（阶梯报告里就写着这个 sha）加本文协议，别把它说成"可复现"。

## 3. 文件

| 文件 | 作用 |
| --- | --- |
| `writer-tasks.mts` | 任务构建：输入记录、写臂指令、gold 标签-值、`hazard` 覆盖表 |
| `collect.mts` | 采集原始输出（含 `finish`/`truncated`/`reasoning_chars`/`thinking`）。采样与思考开关来自 `../lib/sampling.mts`，客户端来自 `../lib/llm.mts`（失败**返回**不抛） |
| `readers.mts` | reader 套件：`json_strict` / `json_extract` / `json_repair` / `yaml` / `nobj` / `nobj_core` / `nobj_schema` / `nobj_schema_core` / `nobj_bounded` / `regex_line` / `line_clean` |
| `field-score.mts` | **唯一的**字段级评分实现（`report.mts` 与所有探针共用）。键名默认归一，`--keyexact=1` 才按字节 |
| `report.mts` | 离线报告：每 reader 的 recall / wrong / extra、对参照 reader 的配对 McNemar、raw-presence 上限、`--show=N` 打印未命中原文 |
| `reader-selftest.mts` | **不占 GPU 的自检**：12 种合成模型输出形态（伪 JSON、markdown 表、围栏、换行长值、全角冒号……）跑全部 reader。任何 reader 改动先跑这个 |
| `long-value-quoting.mts` | P1/P4 的提示版本实验（`PROMPT=` × `FORMS=`，含 `DUMP=1` / `RESCORE=<file>`） |
| `probes/reader-option-ablation.mts` | P3 开关消融（带依赖身份） |
| `probes/json-channel-coercion.mts` | P5 JSON 通道类型/多余键 |
| `probes/whole-line-quote-rule.mts` | I-23 候选容忍的实测（不实现，留证据） |
| `probes/field-label-detectors.py` | 键形谓词 A/B/B2 在真实回复上的精确率/召回率（ISSUES I-10/I-21 证据） |
| `../lib/` | 两个套件共用：`cli.mts`（选项）、`jsonl.mts`（坏行报 `file:line`）、`llm.mts`、`sampling.mts`、`stats.mts`、`table.mts`、`gguf-metadata.mts` |

**一次性 `dbg*.ts` 已删除**（`dbg.ts`…`dbg13.ts`、`dbgk.ts`、`cls12.ts`、`f56.ts`、`thinkprobe.ts`、
`i22-repro.ts`、`multiline-hint-test.ts`）。它们的结论都在本文与 `conformance/ISSUES.md` 里；要复查行为请跑
`reader-selftest.mts` 和 `test/nobj-model-output.test.ts`（后者把写侧数字依赖的模型输出形态钉成单元测试）。

## 4. 加载参考实现的坑（必须记住）

- `@isdk/json-repair` → `eld`：在**没有 `type:module` 的包里用了 top-level await**。
  任何 `require()` 参考实现（`src/*.ts` 或 `dist/index.js`）都会在 esbuild 里炸：
  `Top-level await is currently not supported with the "cjs" output format`。
- 可行做法：**动态 import 绝对路径的 `dist/index.mjs`**（ESM 语义）。`readers.mts` 里已这么做，
  并且加了 **freshness guard**：`src/*.ts` 比 `dist/index.mjs` 新就直接报错，
  因为"默默拿旧 parser 跑基准"是最坏的失败模式。改过 src 先 `npx tsup`。
- 因此 bench 里**所有模块用 `.mts`**：tsx 按扩展名定模块类型，不依赖最近的 `package.json`。
  代价是相对 import 必须带 `.mts` 后缀（本来就该显式），收益是不用在 `bench/*/` 埋
  `{"type":"module"}` 占位 `package.json`。`tsconfig.json` 的 `include` 相应写 `bench/**/*.mts`。

## 5. 复现命令

```bash
cd packages/nobj
npx tsup                                          # 保证 dist 与 src 同步
# 自检（不占 GPU）
npx tsx bench/model-write/reader-selftest.mts
# 采集（Vulkan router，见 ../model-read/README.md 的服务启动方式）
npx tsx bench/model-write/collect.mts --base-url=http://127.0.0.1:8082/v1 \
  --model=MiniCPM5-1B-Q4_K_M --tasks 8 --arms json,yaml,nobj,freeform \
  --corpus plain,hazard --blocks protocol --out bench/model-write/out/writer-1b.jsonl
# 评分（reader 改动后直接重跑这条）
npx tsx bench/model-write/report.mts bench/model-write/out/writer-1b.jsonl
npx tsx bench/model-write/report.mts bench/model-write/out/writer-1b.jsonl --keyexact=1   # 字节精确键名对照
```

## 6. 失败模式清单（写侧观察，逐条对应"reader 要实现哪种容忍"）

<!-- prettier-ignore-start -->
| # | 模型行为 | 严格 reader 后果 | NObj 现状 |
|---|---|---|---|
| F1 | ``` 围栏（标签可能是实体名，如 ```` ```france ````） | YAML/JSON 直接报错 | **原生处理**（设计意图：通用模型几乎总是带围栏） |
| F2 | 伪 JSON（`{ Key: value }`，键不带引号） | `JSON.parse` 失败 | **原生 fastpath**（模型被后期训练成爱输出 JSON） |
| F3 | 多词显示名键 `Official language:` | YAML 可以；JSON 需要引号 | **有 schema 即可**；无 schema 按语义返回文本（I-7 裁决） |
| F4 | 长值换行到下一行 | YAML 整条记录报错（16 字段全丢） | 未处理：值被当成下一个键或丢弃 ← 可修 |
| F5 | 键名整批丢失，只留值序列 | 全部 reader 0 | **只在 `nobj` 臂 + hazard 语料出现，8/8 行**（plain 同臂正常）→ 值太"垃圾"会让小模型丢掉结构；按序定位的容忍**暂不实现**（见 §7 边界） |
| F6 | `no` / `0644` / `null` / `119` 裸标量 | YAML 静默改写（`no→false`、`0644→八进制`） | **schema 声明 `string` 时全部保持原样**（`test/nobj-model-output.test.ts`）。写侧 40 个 wrong 全是 I-11（值吞掉不认识的 `key:` 行），不是类型污染 |
| F7 | `---` 文档起始行 | 无害 | 无 schema 时使推断放弃（有 schema 时待测）I-8 |
<!-- prettier-ignore-end -->

## 7. 提示词暗示预算（hint budget）——评测轴（不是 parser 需求）

写侧第一轮顺带量化了一件事：**"用什么格式写"的暗示越强，模型越听话，但离自然语言越远**。
把暗示做成可数阶梯（`--hint-level`）：

| level | 提示词内容 | 度量 |
| --- | --- | --- |
| 0 | 完全不说格式（"把这条记录写下来"） | 字段找回率、F1–F7 发生率、reader 需要的容忍种类数 |
| 1 | 只说"每行一个属性" | 同上 |
| 2 | 说"每行 `名字: 值`"（不指定键名/引号/缩进） | 同上 |
| 3 | 给完整模板（键名、顺序、引号都指定） | 同上 |

要证的命题不是"level 3 更准"（那显然），而是：**NObj 的目标函数 = 在给定字段找回率下所需的最弱暗示**，
同时报每级的 token 开销。这样"越少暗示越接近自然语言"变成一条可复现曲线，而不是口号。

**边界（负责人裁决 2026-11-08）**：hint 阶梯是**论文需要的评测轴**，不是 nobj parser 现在就该实现的东西。
parser 的行为改动只能来自实验之后的分析总结，不来自阶梯本身。同理 F5 的"按序定位取值"也先不实现。

## 7. 下一步（按优先级）

1. **实现 I-7 的修复**：`full` profile 下允许 schema-less 推断接受"字母+数字+空格"的显示名键
   （带歧义防护），并补 conformance 用例。修完直接重跑 `report.mts` 就能看到 NObj 行的变化——
   这是"基准驱动规范演进"的完整闭环，也是论文的主轴。
2. 加 reader：`nobj + schema`（把输入标签当 schema 传入）作为对照，量化 schema 能补回多少。
3. 模型分层：2B/4B 重跑，看模型层能否补偿（读侧已证明规模能补偿大部分格式效应）。
4. 补 `positional` reader（按 schema 顺序吃值序列）以量化 F5 的可回收上界；补 F4（换行长值）的容忍。
5. reader 公平性条款：`yaml`/`json_*` 目前**享受** `stripFence` 预处理（否则 F1 让它们 0 分毫无信息量），
   NObj 不吃这个预处理（它自己处理）。表里必须注明，否则是偷偷给对手作弊码。
