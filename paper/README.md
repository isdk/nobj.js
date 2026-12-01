<!-- SPDX-License-Identifier: Apache-2.0 -->

# 论文材料与本包同源（A2）

**A2 论文（`../../programable-prompt-engine/wiki/papers-a-pool.cn.md` §A2：规范 + 工具 + 基准）测的是一件事：
把知识写成结构化文本之后，模型的行为变了多少。**
不是"我们有两个实现且它们结果一致"——那是工程侧的回归保险，见下面"不是论文主张"。

## 三条主张，各自的证据（2026-11-29 重定框架：见 `REVIEW-2026-11-29.md`）

**论文不主张"NObj 比 JSON/YAML 更好读"**——手上这批数据不支持这种排名式主张（`nobj_snake` 在安全子集里与纯 YAML 字节相同，格式臂在 4B 上全同分）。论文主张是下面三条：

| 主张 | 一句话 | 证据（表 = `paper/tables/` 生成物） |
| --- | --- | --- |
| **P1 效应可拆解** | "格式"是一捆处理，而且每一臂买的是不同通道：键名语义买的是**理解**（最大，0.8B/1B/2B 都宽），问法买的是**应答意愿**，边界标点买的是**应答通道**（`noans%`，不是理解），结构标记在高档位直接归零。混成一个"格式排名"就不可复现 | `keyname-1b` `keyname-2b` `keyname-08b` `wording` `answer-protocol` `stop` `punctuation` `decode-blocks` |
| **P2 效应被能力门控** | 格式维度随**实测能力**塌缩（同家族 Qwen3.5：0.8B 5.9 → 2B 4.4 → 4B 恰好为 0，有泄漏对照）；跨家族时参数最小的检查点反而更不敏感，所以不写成"规模"；键名维度在每个测过的检查点都宽 | `formats-by-scale` `keyname-2b` `keyname-08b` `representation-cost` `controls` |
| **P3 宽容度可定价** | 对模型输出每撤一档格式约束，字段级 gained/lost/changed 可测；档位就是规格里的选项域，不是修辞 | `ladder` `reader-bracket` `criteria` |

阶梯的每一档就是 P3 的**操作定义**（"少一点约束"必须可数）：档位开关取自一致性套件的选项域
`@isdk/nobj-conformance` 的 `src/corpus.ts`（同一份档位定义），所以"宽容一档"不是修辞。

旧 **C3（键名最小约束）** 作为独立主张**撤回**：写侧逐字 vs 归一化的双路召回只支撑"归一化改的是绑定不是值"，
不构成独立结论；并入 P1 的键名臂（读侧）与 `ladder` 的 `keyNames` 档（写侧）。旧 C1/C2 的"哪种格式更可读"式表述同样改写为上表。

阶梯的每一档就是 C2/C3 的**操作定义**（"少一点约束"必须可数）：档位开关取自一致性套件的选项域
`@isdk/nobj-conformance` 的 `src/corpus.ts`（同一份档位定义），所以"宽容一档"不是修辞。

### 被降级的一根轴：标点（细节，不是主张）

| 项目 | 内容 |
| --- | --- |
| 现在的份量 | 正文只在 §5.9 留一小节 + Table `punctuation`（一个对比一行、六个 tier×语言列）；十臂 × 两 pass 的全表移到 **Appendix C**（Tables `stop`、`token-forms`、`coherence`） |
| 为什么降级 | 事实表语料里标记**不携带信息**：`Capital: Berlin` 与 `Capital Berlin` 是同一命题。那两套 grid 测的是"哪个档位还依赖哪些惯例"，不是"标点让模型更懂"。跨档方向会翻向（1B 亏 4.4 pp 的整块 CJK 标记，2B 赚 2.2 pp），唯一同向重复的对比只有"ASCII `:` 用在中文内容里"（1B −3.6 pp，4B 关闭） |
| 写侧因此**不动** | NObj 仍输出 ASCII `:` + 空格，不加 `separator` 选项，不给 zh 键换默认渲染 |
| 不进论文的那一组 | `bench/model-read/corpus-relations.mts`：标记承载关系（人名↔人名）的语料，六个模型家族 × 2 语言，效应 +14～+50 pp。它证明的是**词 > 符号**，落点是写提示词/写数据的人（key 见名知意），不是序列化器。只留在 `REVIEW-2026-11-30.md` §9，引之前先看它评的是谁 |

## 不是论文主张（工程侧，别引）

| 东西 | 作用 | 为什么不进论文 |
| --- | --- | --- |
| `conformance/` 语料与套件 | 语义是**可实现的规范**而不是某个文件的偶然行为；回归保险 | 它评的是**实现**，一次也没评模型 |
| `@isdk/nobj-conformance` 的 `py/nobj_core.py`（报告里 `role: core`） | 独立实现：证明 `core-0.1` 的文本能脱离 JS 被实现，并**探测规格的过拟合点**（I-32 就是它照出来的） | 它是规格质量的探针；两边一致不等于格式对模型更好 |
| 往返性质 `parse(stringify(parse(t))) === parse(t)` | 写侧与读侧形状自洽（`test/nobj-roundtrip.test.ts`） | 格式自洽性，与模型行为无关 |
| `conformance/REPORT.md` / `REPORT.json` | 工程侧分歧报告（带语料指纹） | 名字里有 "conformance"，容易被误引成论文证据——引之前先看它评的是谁 |

## 复现与纪律

- 每个数字都由命令产出：论文侧 **`npx tsx paper/gen-tables.mts`**（`paper/tables/*.md` → 正文 marker 内嵌；
  `paper/paper.test.ts` 拒绝漂移的表、拒绝正文里凭空出现的百分数）；采数侧（需本地模型服务）
  `bench/model-read/README.md` 里的 `collect.mts` / `analyze.mts` / `pairwise-compare.mts` / `token-cost.mts`，
  写侧阶梯（旧 C2/C3）→ `pnpm bench:tolerance && pnpm bench:tolerance:report`，
  工程侧 → `pnpm conformance:all` / `pnpm conformance:stats`。**`bench/model-read/RESULTS.md`、`bench/tolerance/RESULTS.md` 是实验日志**（含已撤回的结论与旧口径），不得直接引作论文证据；要引就引它对应的 JSONL/JSON 与生成表。**本文不抄数字**（抄数当年怎么失真：`conformance/ISSUES.md` 索引 I-30，正文与修复在提交 `0e8e1dd` 里），
  数字只在各自的 `RESULTS.md` / `REPORT.md` / `paper/tables/` 里，且带**采数时**的 commit 与指纹。
- **引用时引「采数时」那个 commit**，不是生成报告那一次的 HEAD：同一批数据可以在任何时刻被重新渲染，
  能复现它的是采数戳（实现 commit + 源指纹 + 评分代码指纹 + 判据指纹 + 判据包 commit）。
- **未提交的代码不产出可引用的结果**：采数与生成两道都会拒绝；`--allow-dirty=dev` 只供本地挖掘，
  它产出的东西不得进论文，也不得进生成物。旧 commit 的数据**不作废**——已提交的数字会变旧，
  不会变成谎话；但引用时要写明引用的是哪一个 commit。
- 论文不得先于专利申请提交（A/B 池规则：
  `../../programable-prompt-engine/wiki/ip/02-arxiv-and-publication-plan.cn.md`）。
  **投稿前需 owner 确认：走 A 池防御性公开，还是先申请。**未确认前 `paper/paper.md` 只存在本地，不上 arXiv。
- **当前状态（2026-11-29）**：已创建 `paper/paper.md`（英文正文）、`paper/tables/`（15 张生成表）、
  `paper/figures/`（2 张生成 SVG）、`paper/gen-tables.mts`（生成器）、`paper/paper.test.ts`（正文闸门：
  表漂移、正文凭空出现的百分数、图漂移都会让测试失败）。
  当天补上的两处复现：键名臂在第二个推理后端重放（`bench/model-read/out/keys1b-en-cpu.jsonl`、`bench/model-read/out/keys1b-en-cpu-rare.jsonl`，
  表 `keyname-1b-cpu`），写侧阶梯在第二个模型上重跑（`bench/model-write/out/writer-2b.jsonl` +
  `bench/tolerance/out/ladder-writer-2b.json`，表 `ladder-2b`）。
  当天再补：受约束解码基线（`bench/model-write/constraints.mts`，采数见 `bench/model-write/out/cd-line-display-1b.jsonl`、`bench/model-write/out/cd-json-object-2b.jsonl` 等 10 个文件，表 `constrained`）：
  语法把阶梯定价的结构失败**全部**消掉（recall 0→100），但 1B 在语法替它吐出占位键时仍然把值放错槽
  （按槽正确率 23.5），2B 全对；六个 hazard 值在**每种**条件下都逐字节相同（48/48）→ 强制解码与阶梯
  管的是管道两端，不是竞品。
  当天再补：register 臂（只改行标点，`bench/model-read/out/register-zh-1b.jsonl`、`bench/model-read/out/register-en-2b.jsonl` 等 4 个文件，表 `register`）：英文 ≤1.9 pp 且符号不稳；
  中文全角 `：`→ASCII `:` 在 1B −3.9 pp、2B −1.4 pp，且 2B 一个 token 都不多花 → 语域效应真实但窄。
  当天再补：定界标点 + 退化输出通道（复用 `bench/model-write/out/quote-1b-v7.jsonl`、`bench/model-write/out/quote-2b-v7.jsonl` 等 6 个文件，新增判定器
  `bench/lib/degeneration.mts`，表 `quoting`）：同一句话换定界，1B 从 98.5 掉到 0.0，2B 全 ≥96.8；
  1B 出现 6-gram 复读（最多 88 次）→ 一次丢全部字段，2B 0 次。这条把"改个标点就好了"变成可测通道。
  当天再补：**参差缩进已测到三处**——读侧模型（`bench/model-read/out/ragged-en-1b.jsonl` 等四份，五个臂英文 1B 全 88.9）、
  写侧复制（`bench/model-write/out/indentcopy-1b.jsonl`、`indentcopy-2b.jsonl`：模型从不凭空造出参差；2B 把 tab/空格混用块 4/4 逐字复制，reader 只认回 33.3，1B 反而整理后认回 58.3）、
  以及规范侧语料 `../nobj-conformance/cases/90-indentation.json`（1 判分对照 + 5 探针，core-0.1 两实现三种相反结果：**已登记为 `conformance/ISSUES.md` I-38，未裁决**）。
  当天再补：**缩进臂已跑**（`bench/model-read/out/indent3-en-1b.jsonl`、`indent3-en-2b.jsonl`、`indent3-en-4b.jsonl`、`indent3-zh-1b.jsonl`、`indent3-zh-2b.jsonl`，表 `indentation`，臂不变量由
  `bench/model-read/serialization-arms.test.mts` 钉住）：宽度（1/2/4 空格/tab）在所有档位免费（≤2.8 pp），
  **贴左**在中文 1B 值 −10.6 pp（p<0.01）且更省 token；YAML 在 1B 的 −5.6 pp 与边距宽度无关（2 空格与 4 空格同为 83.3）。
  当天再补：**4B register 轮已跑**（`bench/model-read/out/register-en-4b.jsonl`、`bench/model-read/out/register-zh-4b.jsonl`）——
  4B 英文 100.0 到顶、中文 90.0 未到顶而冒号差 **0.0 pp**，即标点敏感度在还有错可动时就退出，比命名效应退得早。
  当天再补：**许可与署名已定**——正文标题下加了作者行（Riceball LEE / Independent Researcher）与许可声明，
  `paper/LICENSE.md` 定文（文本/表/图 CC BY 4.0，代码 Apache-2.0，记录数据 CC BY 4.0），§8 说明"为什么宽松=防御性公开"；
  `paper/ARXIV.md` 是投稿 runbook，`paper/build-arxiv.mts` 产出 `paper/arxiv/{paper.html,paper.pdf,abstract.txt}`
  （摘要 1992 字符，构建时强制 ≤1999）。
  当天再补：**参考文献已逐条核对**（§9 References 共 12 条：arXiv 2408.08656 / 2408.02442 / 2602.05447 / 2607.09665 /
  2604.14862（=AACL 2026 `2026.aacl-long.116`）/ 2609.23742 / 2501.10868 / 2604.25359 / 2603.03306，
  LREC 2026 `2026.lrec-1.593`、EACL 2026、YAML 1.2.2 change log、go-yaml #214）；核对不上标识符的邻近工作**不引用**。
  **仍缺**：
  投稿渠道的篇幅裁剪。
  已知审稿风险与补法见 `REVIEW-2026-11-29.md`（只有小模型、单语料族、写侧只有 8 个输出组——阶梯只主张
  第一档；受约束基线只有 16 条回复/条件、单一语法引擎，正文写成"定位"而非"decoder 比较"）。
- **当前状态（2026-11-30）**：生成表 **25 张**（新增 `keyname-08b`）。闸门两份：`paper/paper.test.ts`
  （表漂移、正文凭空数字、列数一致、outline）与新增 `paper/claims.test.ts`（每个比较级/上限句都登记在
  CLAIMS，写明两侧数字来自哪张表；声明的上限会拿全部生成表的效应量核一遍，越界的表必须写明理由）。
  当天补上**同家族 sub-1B 档**（`Qwen3.5-0.8B-Q4_0`；`bench/model-read/out/scale-08b-en.jsonl`、
  `keys6-en-vk-08b.jsonl`、`leak-08b.jsonl`）：格式维度在同一家族内 **5.9 → 4.4 → 0.0 pp**，
  键名维度在 0.8B 仍宽 **47.8 pp**（占位键 49.2，`camel` 96.9，对参考臂 170/5 discordant，z=12.47），
  0.8B 泄漏对照 3.3%。
  跨家族时参数小的那个在这份语料上均值更高、对格式更不敏感（0.8B Qwen 96.7 对 1B MiniCPM 84.4），
  所以 P2 改成"随**实测能力**关闭"，§6 把"参数曲线"明确列为数据不许可的主张；
  `formats-by-scale` 的 spread/mean 行只对表里那六个臂算，读者可从行内复算。
  正文摘要改过之后必须重跑 `npx tsx paper/build-arxiv.mts`（≤1999 字符是构建期强制的）。
  同日再补：**标题换掉正文术语**（旧的 `a bundle` / `reader tolerance` 只有读过 §5 才懂），现在标题只说
  测了什么、哪两个方向；记号名按判断仍不进标题，但**进摘要第二句**（`NObj`），`§2.1` 标题也改成
  “三个面、一个选项域”。**NObj 不只是 reader**：`stringifyNObj`（写）/ `NObjParseNext`（读）/ `adjustNObjValue`，
  共用 `NObjOptions`；§2.1 现在写明读侧结果落在 writer 面、阶梯落在 reader 面。
  新增 `test/arms-vs-renderer.test.ts`（先测试后文档）：读侧那些臂是 `serialization-arms.mts` 渲染的，
  与包 writer 只差一处——包把会重读成数字的字符串加引号（`0644` 对 `"0644"`），而那正是 hazard 臂故意制造的；
  `core-0.1` 渲染写 canonical key（display name 是 `full` 特性）。摘要现在 1982/1999。
  同日再补：**§2.1 加了“主张什么 / 不主张什么”一段**（组合 + 移植写成主张）：元件不主张（行位/缩进、
  字段名只声明一次——ONTO 在先），主张三件事的**耦合**：标签与契约是同一根指令通道（两面都有数：
  0.8B **47.8 pp** / 1B **86.1 pp**；语法替模型发标签仍付按槽 **23.5**）、容错是**选项域**不是性格（档位=开关值，
  第二实现逐案 grading）、writer 与 reader 共用一个选项面（writer 省略一处引号 = reader 的义务）。
  工具本身是从数据交换一致性测试**移植**过来的，twist 是第二实现兼作“过拟合参考实现”的探针（`I-11/I-32/I-38`
  就是它找出来的）。最后一段写清为何这不是“已知东西的并集”：标记在高档位退场而命名轴在每个测过的检查点都宽。
  `§8` 加了指向该段的说明（那段不是新颖性主张）。
- **查新第二轮（2026-12-01）**：报告在 `paper/PRIOR-ART-2026-12-01.md`（检索式、逐项anticipation、负结果、
  未做的事）。被挡的站点用本地 HTTP 代理 `http://localhost:8088` 取回（tdcommons / researchsquare /
  aclanthology / docs.rs / lightning-yaml 都直取 403 或 404），每个 arXiv id 都用 arXiv API 复核过
  （顺带纠正了一条搜索摘要给错的作者名单）。结论比 11-30 那一轮窄：**命名效应至少两年前就是实践**
  （Instructor 2024-09-26、SNAILS SIGMOD 2025、命名方案 preprint 2025、把字段按约定改名的成品工具）；
  **容错读取已被防御性公开**（TD Commons 8721，2025-10-15），**分档修复在 sub-2B 上已被测**
  （DOI 10.21203/rs.3.rs-11641294/v1，2026-11-05，比本文早三周），成品 reader 早已把容错做成开关；
  **工具是继承的**（JEST 2102.07498、DiffSpec 2410.04249、解析器投票式 differential harness）——§9 原来
  只说“老传统”不给编号，现在给了；拆解与“答没答”分层也有在先邻居（2608.20356、2607.24268），
  泄漏对照是常规对照（2610.04888 用掩实体做同一件事）。没检索到的只剩：写在规范里的**档位开关**由
  **独立第二实现逐案 grading**、固定渲染只换标签且把占位臂与命名 spread 分开并在第二套 serving stack/第二
  家族复现、读写两侧作为同一选项面的两次测量。参考文献加到 **38 条**（新增 24–38），§2.1 措辞按此改窄
  （“instruction channel” 是别人的词，带编号引用）。专利文本检索新增 8 条编号；分类检索仍要 counsel。
  **同日补：自家在先发布被漏了**——`@isdk/json-repair`（github `isdk/json-repair.js`）**2026-01-30**
  就已公开（GitHub created 02:17Z；npm 0.1.1 02:18:35Z、0.1.2 10:19:08Z；MIT）：`keyMatching`（跨大小写/
  分隔符的键名解析）、`stringCaptureStrategy`（声明的多词键即使未加引号也是值边界）、`coerceTypes`（保留前导零）、
  `additionalProperties`。它是本邻域里“容错=开关”最早的**可证日期**，比 RS 分档修复 preprint 早十个月。
  稿件此前**没披露阶梯依赖它**：`pseudoJson` 在 core 是 off、其他档是 repair，上沿档位走的正是它（run 的
  provenance 里写的是 `0.1.2`，`I-22` 就是它翻转过测量）。§4 现在写明调用点、版本事实、以及哪些东西不依赖它
  （core 与 Python 第二实现）；参考文献加 **entry 39** 自引。IP 后果：自己 2026-01-30 的公开即是在先技术——
  美国宽限期到 **2027-01-30**，EP/CN 绝对新颖性下该部分已不可申请；可申请的只剩 json-repair 里没有的部分
  （规范定义的一致性档位 + 独立第二实现逐案 grading + 固定布局读侧臂设计）。另开新项：`nobj.js` /
  `nobj-conformance` 都未公开（org 的 54 个公开仓里没有，npm 也没有 `@isdk/nobj`），所以走 A 池就必须把
  criteria 包一起发，否则 §2.1 的“别人可复跑”做不到。

- **2026-12-01（同日再补：`0.1.3` 已发布，以及版本号不指认代码）**：owner 指出 `0.1.3` 已发。用
  `npm view`（直连 `registry.npmjs.org`）复核：`0.1.3` 发布于 **2026-11-30T23:19:07Z**，`latest=0.1.3`。
  本 screen 早先用 `curl` 走本地代理查 registry，拿到的是**镜像**的旧数据（`latest=0.1.2`、`0.1.3` tarball
  404）——§9 记下这条工具误差。同一次复核确认 `@isdk/nobj` 与 `@isdk/nobj-conformance` 仍在 npm 上 404。
  顺带查出真问题：`v0.1.2..v0.1.3` 共 **26** 个提交，其中 2026-11-09/10 两个修复（声明的多词键作值边界、
  Schema 声明的类型不再被忽略）正是 `ladder` 那些 run 用的代码（run stamp 的实现提交 `3a2ead0`，2026-11-29），但
  依赖版本号从 1 月到 11-30 都没 bump，所以 run 里印的 `0.1.2` 指的是**一月的 tarball**，复现不了这些行；
  workspace 依赖下 `implDeps()` 读的是被 symlink 的本地 `package.json`，而 gate 不看依赖工作树是否 dirty。
  记为 `conformance/ISSUES.md` 未决项 **I-39**（provenance 要记依赖的 commit 而非版本；依赖脏=测量脏），
  §4 也照实写明。IP 侧：11 月那批内容自身公开日是 **2026-11-30**，自己的宽限期到 **2027-11-30**，同日起
  它对别人也是在先技术。

- **2026-12-01（同日三补：钉住 `0.2.0`，按新依赖重新 derive，主张未动）**：owner 发布
  `@isdk/json-repair@0.2.0`（npm **2026-12-01T11:12:32Z**，GitHub `v0.2.0` → `5dd9e86`；已把 npm 包解压到干净目录
  与工仓 `v0.2.0` 源码逐项探针比对，7/7 行为一致，不是旧 dist）。它把 `locate`（在散文/围栏里定位 JSON）、
  `wrapArrays`、`literals`、`escapes` 变成默认，changelog 自己把前两条标 BREAKING。所以 NObj 不再继承依赖默认：
  `src/options.ts` 的 `REPAIR_BASE` 把依赖的 7 个开关**写出来**（`locate:false`、`literals:false`、`wrapArrays:true`、
  `dangling:true`、`escapes:'json5'`、`unescapedQuotes:'keep'`、`comments:false`），类型取与依赖 `RepairOptions` 的交集
  ——依赖改名就编译不过，而不是静默回到它的默认值。ladder 的括号档从此**按 release 定义**：`REPAIR_BRACKET.pinned`
  记下它测的是哪个库的哪个版本（该档故意不传选项，测的就是库自己的默认值，所以版本=含义），装别的 minor 直接拒跑。
  **重测结果**（12 份报告，模型字节不变）：NObj 自己的六档 L1–L6 **逐字段未变**；括号档在两个带花括号的输出组
  0.0 → **81.3**，另六组仍 **0.0**（那些字节里没有花括号可定位）。论文改动：摘要措辞、§4 改为“按 release 说话 +
  依赖 commit 进 stamp”、§5.5 括号条目重写、图 2 注重写、ladder 表注印 `@isdk/json-repair@0.2.0+5dd9e86`、
  entry 39 补 `0.2.0` 与发布时刻。`I-39` 进索引（路 A/B 已落地，并按干净 release 重新 derive），`I-40` 记下“依赖默认
  开关渗入档位含义”以及留下的裁决：要不要把 0.2.0 的“定位 + 按 schema 排序候选片段”当成 ladder 的**新档**来测。
  IP 侧：`0.2.0` 新增的内容（散文内定位 JSON、按 schema 给候选片段排序、`discarded`/`onDiscard`/repair flags）
  公开日是 **2026-12-01**，自身宽限期到 **2027-12-01**，同日起对别人也是在先技术——可申请的残留又少一块。
