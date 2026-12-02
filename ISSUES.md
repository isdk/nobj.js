<!-- SPDX-License-Identifier: Apache-2.0 -->

# ISSUES —— 只记**未决**的事；已修复的不在这里记账

**规矩**：缺陷修好了就从这里删掉，证据进提交注释——修它的那次提交同时包含记账正文与代码，
`git show <hash>` 就是完整记录。本文件因此只有两种东西：

- **未决项**：未裁决、暂不改代码、实验事实与结论（它们约束以后的工作，不是"已经修好的缺陷"）；
- **索引**：每个已结的 issue 一行——ID、一句话结论、记账所在提交。

索引不是账本的替身，是**引用的落点**：代码注释、bench 文档、套件 README 都引 `I-xx`（**语料不引**：
`validateCorpus()` 拒绝任何判据引用工程账本，判据只引 `examples/`、`OPEN-QUESTIONS.md D<n>`、`README.md §…`）。删账而不留索引，等于制造指向空气的引用。闸门（`conformance/docs-hygiene.test.ts`）钉三件事：

1. 本文件不得出现"已修复 / 已修 / 已实现 / 已结 / 已补 / ✅"状态的条目；
2. 两个仓库的代码与文档里出现的每个 `I-xx`，都必须能在本文件解析——未决条目或索引行；
3. 索引里的 hash 必须是本仓库真实存在、且当时确实动过这份账本的提交。

编号复用过的两个（I-6、I-15）：未决的那半留在下面，已结的那半的结论分别并入 I-27（计数器口径）与
I-21（档位收口与功能开关）。

## 索引（已修复 / 已裁决 / 已结案：证据在提交里；本表截至 2026-11-13）

| ID | 结论 | 提交 |
| --- | --- | --- |
| I-1 | `core-0.1` 的布尔词表只有英文，与"CJK 键与值"冲突 → 按档位补齐词表，裁决 D4 | `75a9bc7` |
| I-2 | 无 schema 的推断模式文档/实现/语料三者不一致 → 裁决 D5：`undefined` ≡ `{}`，推断只在 `full` | `75a9bc7` |
| I-3 | 无 schema 模式下往返性质被破坏 → 随 D5 修复；论文措辞限定为 full 档 | `75a9bc7` |
| I-4 | 曾决定把 Python 第二实现"冻结不维护" → 该决定已撤销：它是独立的 `core-0.1` 实现与规格过拟合探针（见 I-28） | `75a9bc7` |
| I-5 | CJK 语料覆盖太薄 → 补 `cases/30-cjk.json`（D6/D7） | `75a9bc7` |
| I-9 | `core-0.1` + 空 schema 永不推断对象 → 升格为规范：推断属 `full`，语料反向钉住（D5） | `a326f30` |
| I-10 | 声明 `name` 后 canonical 键反而不被接受 → 键名匹配改为 canonical/display 都认 | `a326f30` |
| I-12 | JSON 形态里"含空格的键"被错切：根因在上游 `@isdk/json-repair`，owner 已修（见 I-22）；最小复现由 `test/nobj-parse.keyname.test.ts` 固定 | `a326f30` |
| I-13 | 档位收口：别名归一化属 `full`；写侧原本忽略 `options.profile` → 已实现 | `a326f30` |
| I-14 | "什么是键"没有规范导致两套实现真分歧 → 已裁决并写成语料 `cases/60-field-label-grammar.json` | `a326f30` |
| I-17 | runner 静默失败 + 过期结果被当成现值 → 工具修复 | `a326f30` |
| I-18 | 强调标记分层：我曾把测试期望改成迁就实现，已回滚；分层规则进语料 `cases/70-emphasis.json` | `a326f30` |
| I-19 | 结构与命名：新功能单独成文件、类型名要能脱离上下文读懂 → 已重构 | `a326f30` |
| I-20 | 选项默认值在解析递归里被反复推导、默认档位无契约 → 已修 | `a326f30` |
| I-21 | `fences`/`pseudoJson` 在 core-0.1 也默认开，与文档矛盾 → 方案 A：模型输出容错属 `full`，core 字面取文；四个功能开关不是新档位（同一提交实现） | `a326f30` |
| I-22 | 围栏 + JSON 修复路径的测量曾被 `json-repair` 的带空格键名缺陷翻错 → 上游修复后重测；教训是**依赖版本必须进 provenance**（见 I-37 里未做完的部分） | `a326f30` |
| I-24 | NObj 把自己的 options 直接传给 `jsonRepair`，那边开关一个都没生效 → 已修（开关映射） | `a326f30` |
| I-27 | 报告把一条用例数两遍、对过期结果照常放行（含"计数器口径重叠"那次复用编号的旧账）→ 报告成为纯函数 + 完整性码（STALE/SUITE/DUP/UNKNOWN/MISSING），过期即拒并 exit 1 | `bc3ca5c` |
| I-28 | 第二实现会静默少判（没 schema 就当不支持）→ 未实现的开关值必须显式 `skipped`；信封声明支持面；跨语言三态判定由测试钉住 | `5816d5d` |
| I-29 | 三条探针结案 + 两处比较语义分歧 → runner 与记录用同一个断言谓词（`caseMatches`）；语料本身开始被 `validateCorpus()` 检查；新增裁决 D9 | `5cc2995` |
| I-30 | 文档里的数字全部过期（写 11 条实际 23 条、README 写 76/71 实际 79/75）→ 文档闸门：手抄一致性数字即失败，`conformance:stats` 才是数字的住处 | `0e8e1dd` |
| I-31 | 提交进仓库的 run log 让坏掉的实现全绿（改坏 `nobj_core.py` 后仍 204 passed）→ run log 不再提交、测试现场执行实现 | `9682d3d` |
| I-33 | 报告把"缺裁决"数成 divergence，还把未判探针算进"双方都判分"的分母 → 未判探针分歧单列 `Open disagreements`，退出码只由判过分歧驱动 | `a56ade2` |
| I-34 | 四处文档把工程产物当论文主张卖；信封 `role: "paper"` 邀请误引 → 论文主张改为 C1/C2/C3，`role` 改 `"core"`，加文档闸门 | `9bd3d51` |
| I-35 | 判据与被判的实现同仓：读判据必须先拿一个实现 → 拆成独立包/仓库 `@isdk/nobj-conformance@0.1.0`（语料指纹 `d35ecabc7163fe63` 搬迁前后不变） | `c15e75a` |
| I-36 | 合并两个 run 目录后同一实现被判两次（每行列和都对、旧检查全过）→ 新增完整性码 `DUPIMPL`，`loadRuns` 的 `file` 带目录 | `c15e75a` |
| I-37 | 工程侧消费套件包 `dist`：生成器会无声落后于判据源码；只发 ESM 还会让 CJS 侧崩 → 双格式产物 + `needsBuild()` 新鲜度闸门（`conformance/suite-build.mts`） | `6b95ace` |
| I-39 | workspace 依赖下，provenance 里的**依赖版本号不指认代码**：ladder 的 stamp 印着 `0.1.2`，用的却是依赖仓库 2026-11-09/10 的修复（npm 上那份 1 月的包复现不了这些行）；依赖工作树脏也不被拦 → `implDeps()` 对被 symlink 到外部仓库的依赖输出 `版本+commit`，依赖仓库里**能进代码的**未提交路径（`src`、`dist`、`py`、`package.json`）同样算不可引用，已记录的 run 不事后改 stamp 但报告与表把漂移说出来（`depDrift()`）；12 份 ladder 报告按干净的 `0.2.0+5dd9e86` 重新 derive | `1b30631` |

## I-6（2026-11-07 实测）`@isdk/json-repair` 在评分面里的实际占比

复现：在 `src/nobj-parse.ts` 的两处 fastpath（含 ` ``` ` 围栏且语言为 json；或 `isJsonObjectStr(text.trim())`）上加 `process.env.NOBJ_NO_JSON_FASTPATH === '1'` 门控，然后跑一遍语料的 parse 用例，逐条比对开/关结果。

| 指标 | 数 |
| --- | --- |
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
| --- | --- | --- |
| `Official language: Italian\nCapital: Berlin` | 返回原始字符串 | `{"Official language":"Italian","Capital":"Berlin"}` |
| `official_language: Italian`（schema 声明的是 `Official language`） | 字符串 | 只拿到 `Capital`（不会把 snake 猜成显示名） |

写侧基准里 `nobj_schema` 行因此从 **0.0 → 100.0**（freeform/plain，128 字段）。
需要跟进的**不是**"让无 schema 也能读多词键"，而是两件事：
(1) 规范里把"显示名键需要 schema 声明"写明确（现在文档只说显示名合法，没写它依赖 schema）；
(2) 是否提供**键名归一化**（`official_language` ↔ `Official language`）作为可选便利，属于规范决策，不是缺陷。

原报告（保留作为实验观察）：

`NObjParseNext(text, {}, {profile:'full'})`：

| 输入 | 结果 |
| --- | --- |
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

**负责人裁决（2026-11-08）：nobj 应当按 schema 声明的类型来**——类型保护本身已验证有效
（`type:'string'` 下 `yes→"yes"`、`0644→"0644"`、`null→"null"`、`N/A→"N/A"`、`119→"119"`，
整块 ``` 包裹也保持，见 `test/nobj-model-output.test.ts`）。剩下的 wrong 全是 I-11 的边界问题，不是类型问题。

## 附：写侧观察到的模型行为（不是 NObj 缺陷，供规范参考）

- **结构塌缩**：`nobj` 写臂 + hazard 语料下，MiniCPM5-1B **8/8 行**把键名全部丢掉，只输出值序列：
  ` ``` france / Berlin / Italian / 0644 / yes / N/A / 12 / 213 / 119 / null / 1789 / no / ... ``` `
  同一模型在 plain 语料的同一写臂下正常输出带键的行（81.3% 可恢复）。
  → 值本身"看起来像垃圾"会让小模型放弃结构。是否要"按 schema 顺序定位取值"的容忍，属于**实验后再决定**的规范决策（负责人：先实验分析，不提前实现）。

## I-15（实验方法学，不是解析器缺陷）**提示措辞本身是首要失败通道**

写侧措辞实验（原 `multiline-hint-test.ts`，脚本已删除；7 写法 × 提不提格式名 × 是否给占位例子，n=8/格，两个 reader 计分，条件与结论全在 `bench/model-write/README.md` P0 一节）发现：

- **换一种等价说法，2B 从 100% 掉到 0%**（`quoted` 条款改写前后）。语义相同，效应消失。
- 指令句会被**字面化进输出**：`Start your reply with the first name.` → 输出 `First name: First name`，随后原样回显数据块。
- 给 worked example 反而降低遵循率（`oneline`/shape：2B 88% → 13%；1B 38% → 0%）。例子必须用**与数据无关的占位内容**，
  否则测的是抄写而不是理解。

规范含义：任何"某种写法更好/更难"的结论都必须绑定**逐字提示文本**（版本号 + 原文入附录），并把**改写敏感性**作为报告项。

## I-16（实验事实，暂不改代码）值里含引号：解析侧已支持，写侧规则不可靠

解析侧事实（`NObjParseNext`，无需新代码）：双引号、**单引号都会剥离**；`\"` 转义能正确还原；
**引号不配对不修**（`Note: "closed` → 值里留一个 `"`）；渲染器 `stringifyNObj` 目前**总是**双引号 + 转义内部 `"`。

写侧实验（`bench/model-write/long-value-quoting.mts`，1B，n=6/格，两 reader 计分）：
提示因子 = 值只含 `'` / 只含 `"` / 两者都含；写法 = 双引号 / 按内容翻转引号（不转义）/ 缩进块 / 一行不引号。

| 值类别 | 双引号 | 翻转引号 | 缩进块 | 一行 |
| --- | --- | --- | --- | --- |
| 只含 `'` | 0 | 0 | 0 | 0 |
| 只含 `"` | 33 | 0 | 0 | 17 |
| 两者都含 | 33 | 67 | **83** | 33 |

转义产出率 **0.0 次/条**：模型不写反斜杠，`flip` 规则也不被遵循（除了"两者都含"这一类歪打正着）。

**但这轮结论还不能用来改代码**，因为 fid 里混进了三个提示污染（与 P0 措辞实验同一类）：
提示里的模板片段 `NAME: VALUE` 被当成字段名输出（`NAME: SQU-0`）、整行大写化（`THE FARMER'S MARKET CLOSE…`，还带拼写损坏）、
以及 `Site: :sq-0` 这种冒号噪声。下一轮必须：提示里不出现 `X: Y` 形状、打分增加大小写不敏感对照、n≥12，
否则测的是抄写与漂移，不是引号策略。裁决建议：在那轮之前不动 `textify`/`stringifyNObj` 的引号策略。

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
| --- | --- | --- |
| `quote-2b-v5.jsonl` | 56/144 (38.9%) | 83 → **122**（+47% 相对） |
| `quote-2b-v6.jsonl` | 10/144 (6.9%) | 73 → 83（+14%） |
| `quote-1b-v3.jsonl` | 26/144 (18.1%) | 15 → 17（+13%） |
| `writer-1b.jsonl` | 0/64 (0.0%) | 无变化（证明门没有副作用） |

## I-25（实验结果）提示结构因子：块顺序、续写缩进单位、逐字模板天花板（`bench/model-write/README.md` P4）

fid%（每格 n=36，`temperature=0, seed=42, thinking off`）：

| 因子 | 臂 | MiniCPM5-1B | Qwen3.5-2B |
| --- | --- | --- | --- |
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

- `src/options.ts` 的 `REPAIR_BASE` 把 NObj 依赖的 7 个依赖开关**写出来**：`locate:false`、`literals:false`、
  `wrapArrays:true`、`dangling:true`、`escapes:'json'`（2026-12-02 之前是 `json5`，被 I-41 改了）、
  `unescapedQuotes:'keep'`、`comments:false`。
  类型取它与依赖 `RepairOptions` 的交集：依赖改名/删开关就编译不过，而不是静默回到它的默认值。
  其中 `wrapArrays` 与 `escapes` 是**有意接受**的新行为（声明列表下的单个对象成一项；值里的 `\n`
  按换行读），因此 `test/nobj-json-repair-options.test.ts` 把这两条按行为钉住。
- `bench/tolerance/ladder.mts` 的 `REPAIR_BRACKET` 记下 bracket 是**哪个库的哪个版本**（`@isdk/json-repair@0.2.0`）。
  bracket 故意不传选项（测的就是它自己的默认值），所以版本就是它的含义：`repairBracketIssues()` 进了
  `rungIssues`，装了别的 minor 就拒绝跑仪器。
- `fences` 与 `locate` 的分工从此明确：读围栏只有 R3（`fences: extract`）一档，`locate:false` 保证上沿
  不会替 NObj 做这件事。

**已重测（2026-12-01 晚）**：12 份 ladder 报告按 `0.2.0+5dd9e86` 重新 derive，模型字节不变。结果干净：
NObj 自己的六档 L1–L6 **逐字段未变**（`paper/tables/ladder*.md` 与旧表逐字相同），只有括号档动了——
在两个带花括号的输出组上从 0.0 升到 81.3，另六组仍是 0.0（那些字节里没有花括号可找）。
所以 0.2.0 的改动对本文主张没有影响，对“括号那一行是什么意思”有：**论文 §4/§5.5 与 ladder 表注已改成
按 release 说话**（表注现在直接印 `@isdk/json-repair@0.2.0+5dd9e86`）。

**留给裁决的一件事**：要不要把 0.2.0 的“在散文/围栏里定位 JSON + 多片段按 schema 打分排序”当成 ladder 的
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
