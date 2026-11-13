<!-- SPDX-License-Identifier: Apache-2.0 -->

# 论文材料与本包同源（A2）

**A2 论文（`../../programable-prompt-engine/wiki/papers-a-pool.cn.md` §A2：规范 + 工具 + 基准）测的是一件事：
把知识写成结构化文本之后，模型的行为变了多少。**
不是"我们有两个实现且它们结果一致"——那是工程侧的回归保险，见下面"不是论文主张"。

## 三条主张，各自的证据

| 主张 | 一句话 | 证据（协议 + 生成物） |
|---|---|---|
| **C1** 理解力 | 同一批事实写成不同结构，模型**读**得更准、更少弃答，且随嵌套深度的衰减不同 | `bench/model-read/`（协议）· `bench/model-read/RESULTS.md`（生成） |
| **C2** 宽容度前沿 | 对模型**输出**的格式约束能撤到哪一档，解析侧仍能还原结构；每撤一档，代价是什么 | `bench/tolerance/`（阶梯协议）· `bench/tolerance/RESULTS.md`（生成）· `bench/model-write/` |
| **C3** 键名最小约束 | 要求模型给出合适的键名，但不要求逐字命中：归一化放在解析器里还是消费方里，各值多少 | `bench/tolerance/`（键名合规 + 逐字/归一化双路召回）· `bench/tolerance/RESULTS.md` |

阶梯的每一档就是 C2/C3 的**操作定义**（"少一点约束"必须可数）：档位开关取自一致性套件的选项域
`@isdk/nobj-conformance` 的 `src/corpus.ts`（同一份档位定义），所以"宽容一档"不是修辞。

## 不是论文主张（工程侧，别引）

| 东西 | 作用 | 为什么不进论文 |
|---|---|---|
| `conformance/` 语料与套件 | 语义是**可实现的规范**而不是某个文件的偶然行为；回归保险 | 它评的是**实现**，一次也没评模型 |
| `@isdk/nobj-conformance` 的 `py/nobj_core.py`（报告里 `role: core`） | 独立实现：证明 `core-0.1` 的文本能脱离 JS 被实现，并**探测规格的过拟合点**（I-32 就是它照出来的） | 它是规格质量的探针；两边一致不等于格式对模型更好 |
| 往返性质 `parse(stringify(parse(t))) === parse(t)` | 写侧与读侧形状自洽（`test/nobj-roundtrip.test.ts`） | 格式自洽性，与模型行为无关 |
| `conformance/REPORT.md` / `REPORT.json` | 工程侧分歧报告（带语料指纹） | 名字里有 "conformance"，容易被误引成论文证据——引之前先看它评的是谁 |

## 复现与纪律

- 每个数字都由命令产出：C1 → `bench/model-read/README.md` 里的 `collect.mts` / `analyze.mts`
  （需要本地模型服务），C2/C3 → `pnpm bench:tolerance && pnpm bench:tolerance:report`，
  工程侧 → `pnpm conformance:all` / `pnpm conformance:stats`。**本文不抄数字**（抄数当年怎么失真：`conformance/ISSUES.md` 索引 I-30，正文与修复在提交 `0e8e1dd` 里），
  数字只在各自的 `RESULTS.md` / `REPORT.md` 里，且带**采数时**的 commit 与指纹。
- **引用时引「采数时」那个 commit**，不是生成报告那一次的 HEAD：同一批数据可以在任何时刻被重新渲染，
  能复现它的是采数戳（实现 commit + 源指纹 + 评分代码指纹 + 判据指纹 + 判据包 commit）。
- **未提交的代码不产出可引用的结果**：采数与生成两道都会拒绝；`--allow-dirty=dev` 只供本地挖掘，
  它产出的东西不得进论文，也不得进生成物。旧 commit 的数据**不作废**——已提交的数字会变旧，
  不会变成谎话；但引用时要写明引用的是哪一个 commit。
- 论文不得先于专利申请提交（A/B 池规则：
  `../../programable-prompt-engine/wiki/ip/02-arxiv-and-publication-plan.cn.md`）。
- **尚未创建**：`paper/paper.md`、`paper/figures/`、`paper/tables/` 目前不存在；创建后由上面的命令喂数。
