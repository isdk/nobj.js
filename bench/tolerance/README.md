<!-- SPDX-License-Identifier: Apache-2.0 -->

# bench/tolerance —— 宽容度阶梯（论文 C2/C3 的自变量）

**一句话**：这一目录测的是"**我们对模型输出的格式要求能松到什么程度，代码还能把结构还原出来**"，
以及"**键名的约束能松到什么程度**"。前者是 C2，后者是 C3。读侧理解力（C1）在 `../model-read`。

它不动模型、不动库：把**已经记录在案的模型输出**（`../model-write/out/*.jsonl`）用一串 reader 重读一遍。
所以每一档看到的是同一批字节，档间差是**配对**差，不是两组独立均值。

## 阶梯（`ladder.mts`，每档只加一条宽容度）

| 档 | 含义 | 是生产吗 |
| --- | --- | --- |
| L0 | 只接受严格 JSON | 括号：如果我们直接要求 JSON |
| L1 | `core-0.1`：行通道 + 键名字节相等 + 文本按字面 | 否，最小契约 |
| L2 | + 键名归一化（`official_language` == `Official language`） | 否 |
| L3 | + 代码围栏是排版，不是内容 | 否 |
| L4 | + 整行 `**粗体**` 的标记不进入值 | 否 |
| L5 | + 伪 JSON 走修复（**这就是 `profile: 'full'`**） | **是** |
| L6 | + 任何键形状的行都算值边界（ISSUES I-11 未裁决） | 否，故意在生产之上 |
| L7 | + 外部通用 JSON 修复工具（吃原始字节） | 括号：不属于格式主张 |

`ladder.test.mts` 钉住四件事：每档**恰好**加一条宽容度；用到的开关都在一致性套件的选项域里
（`@isdk/nobj-conformance` 的 `src/corpus.ts` 里的 `OPTION_DOMAINS`）；标 `production` 的那一档解析结果与 `profile:'full'`
逐字节一致（阶梯的上端必须就是发布的解析器）；每一档在测试样例上**至少多救回一个 gold 字段**
——救不回任何事的档不是刻度，是装饰。

## 响应变量（每个都有一处实现，不重复实现）

| 量 | 定义在哪 | 说明 |
| --- | --- | --- |
| 字段召回 % | `../model-write/field-score.mts` | **唯一评分器**。本目录不再写第二个评分器 |
| 档间差（pp）+ 显著性 | `score.mts` → `../lib/stats.mts` 的 McNemar | 配对在**字段级**：救回 3 个、弄坏 1 个看得见 |
| 宽容度的代价 | `distance.mts` | 获得 / 失去 / 值被改变 / 变对 / 变错 —— "能不能解析"回答不了这个 |
| 键名合规 | `key-compliance.mts` | 在归一化**之前**统计：逐字命中 / 只有归一化才命中 / 改名 / markdown 装饰 |

## 纪律（本目录的硬规矩，都对应过已记录的失败类型）

1. **数字只进 `RESULTS.md`**（`pnpm bench:tolerance:report` 生成，每批数据带上采数时的 commit 与指纹）。本 README 不抄数，
   和一致性侧 `conformance/ISSUES.md` 索引 I-30（正文在提交 `0e8e1dd`）是同一条规则。
2. **评分器只有一个**。召回来自 `field-score.mts`；再写一个就是第二个意见（I-27 那张列和不相等的表）。
3. **只重读已记录的字节**：不重新调用模型、不改输出。`RESULTS.md` 里写明输入文件与行数。
4. **拒绝陈旧构建**：`collect.mts` 走 `readers.mts` 的 `nobjParse()`，`src/` 比 `dist/` 新就直接报错。
   基准测一个没发布的解析器，比不测更糟。
5. **reader 和提示措辞不能同时变**。`../model-write/README.md` 记着一轮 P0 实验把两者一起动，
   结论不可解释。本阶梯只动 reader；提示侧因子（bare / shape / named）是另一次运行。
6. **不假设宽容有益**。`../model-write/probes/reader-option-ablation.mts` 已经测出最严档在写侧召回上
   高于生产 `full`。符号是结果，不是设计意图（见 `distance.mts` 为什么要保留正负号）。
7. **L7 是括号，且吃原始字节**：它不做围栏剥离，所以和 `readers.mts` 里那个 `json_repair` reader
   **不是同一个量**，两个数字不能互相引用。
8. **数字带出处，脏树不出门**（`../../conformance/provenance.ts`）。`collect.mts` 打分前先看两个仓库的状态：
   实现的 `src/`、评分代码（本目录）、判据包 —— 有未提交改动就拒绝采数。`report.mts` 只认**采数时**记下的
   commit、`src/` 指纹、评分代码指纹、判据指纹，判据指纹与当前语料不一致就拒绝生成 `RESULTS.md`。
   两条边界：
   - **旧 commit 不作废结果**：已提交的数字会变旧，不会变成谎话；未提交的数字没有可检出的出处，连「旧」都算不上。
   - **`*.test.mts` 不算**：测试文件不参与打分，未提交它不影响下一批数字。
     理由：论文引用的是这张表。旧做法是在**生成报告那一刻**读 `HEAD` 盖章——今天重跑昨天的数据，
     报告就声称自己属于今天的代码；现在戳在采数时，生成时另说一句「本次 HEAD 是 X」，不改数据。

## 命令

```bash
pnpm bench:tolerance            # 重读所有 writer jsonl，表打到 stdout，明细写 bench/tolerance/out/
pnpm bench:tolerance:report     # 由 out/ 的明细生成 RESULTS.md（先检查出处）
pnpm bench:tolerance:dev        # 明知未提交也要看：只供本地挖掘，结果不得写进论文
npx vitest run bench/tolerance  # 离线单测（样例是写死的 fixture，不调模型）
```

## 还缺什么

- **因子 A（要求模型遵守的格式约束强度：bare / shape / named）**：需要新的模型运行，`writer-tasks.mts`
  的 `INSTRUCTION` 目前只有 json/yaml/nobj/freeform 四组，不是同一变量的三级强度。
- **档位阶梯的小模型复现**：现有记录只有 1B（`writer-1b.jsonl`）；2B/4B 的同批 writer 输出未记录。
- C3 的键名实验要补**故意改名**的语料：现在只能观测模型自己改不改名，不能测"我们少给约束"的因果。
