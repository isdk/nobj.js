# 一致性测试：这一侧是工程实现，判据在 `@isdk/nobj-conformance`

**判据、语料、档位定义、报告生成器、接入协议、第二实现（Python）都在另一个包/另一个仓库**：
`@isdk/nobj-conformance`（同级目录 `../nobj-conformance`，见它的 `README.md`）。
拆分理由与文件清单在那边；这里只写这一侧剩什么。

## 这一侧的东西

| 路径 | 角色 |
| --- | --- |
| `conformance/ISSUES.md` | **只记未决项** + 「已结 → 提交」索引：修好的缺陷从账本删掉，证据在修它的那次提交注释里。判据侧的裁决账本在套件包的 `OPEN-QUESTIONS.md` |
| `conformance/conformance.test.ts` | **工程实现的主跑法**：语料作为 vitest 用例逐条断言 → 信封写入 `conformance/.out/` |
| `conformance/run-ref.ts` | 工程实现的跑法封装：在进程内跑 `src/`，产出结果信封 |
| `conformance/stamps.ts` | 给**实现**打指纹：`src/` 内容指纹 + 依赖解析版本（语料指纹由套件提供） |
| `conformance/provenance.ts` | 把结果钉到**产生它的代码状态**：两个仓库的 commit、未提交路径、`src/` 指纹、评分代码指纹、判据包生成器指纹；并给出「这组数字能不能引用」的判定 |
| `conformance/report-cli.ts` | 合并两侧信封 → 写本仓库的 `conformance/REPORT.md` / `REPORT.json`（报告的所有者在这里），并执行落盘规则：**未提交的代码不产出提交版报告** |
| `conformance/suite-build.mts` | 判据包的**新鲜度**闸门：`src/` 比 `dist/` 新就重建；只有发布版 `dist/` 就不动；两边都没有就硬失败（索引 I-37） |
| `conformance/report.test.ts` | 报告语义闸门（完整性、列和、分歧定义、探针不计数） |
| `conformance/provenance.test.mts` | 出处闸门：脏树必须被识别为脏、干净树不得误报；哪些情况**不**算作废 |
| `conformance/report-cli.test.mts` | 落盘闸门：不可引用的报告永远进不了提交路径，`--allow-dirty=dev` 只进 `.out/` |
| `conformance/run-logs.test.ts` | 闸门：run log 不得被 git 跟踪；判第二实现的测试必须**现场执行**它 |
| `conformance/docs-hygiene.test.ts` | 文档闸门：命令/路径必须存在（跨包解析）、数字不得手抄、记账必须标时间片、论文口径不得混工程口径 |
| `conformance/REPORT.md` / `REPORT.json` | **生成物**（提交）：唯一可引用的工程报告 |
| `test/nobj-roundtrip.test.ts` | 用同一份语料做 parse↔stringify 往返性质检查（工程性质，不是论文主张） |

## 命令

```bash
pnpm run conformance         # 示例→语料同步检查 → TS 实现 → Python 实现 → 报告（工程口径全链）
pnpm run conformance:all     # 同上但跳过语料生成检查：改完 src/ 后最快的一次全跑
pnpm run conformance:ref     # 只跑工程实现 → conformance/.out/results-nobj-ref.json
pnpm run conformance:py      # 只跑第二实现（套件包内） → 套件包的 .out/
pnpm run conformance:report  # 只重新合并报告（完整性 + 可引用性两道检查）
pnpm run conformance:report:dev  # 只在本地挖掘：明知未提交也要看，数字进 .out/REPORT-dirty.*，不落提交路径
pnpm run conformance:validate # 只校验语料本身（套件包）
pnpm run conformance:stats   # 语料分布（套件包）
pnpm run conformance:suite   # 只跑套件包自己的测试
pnpm run examples:check      # CI：语料是否与规范示例同步（套件包）
```

## 可引用性：结果必须说得出它是哪段代码跑出来的

`REPORT.md` 顶部现在有一行 `Produced from:`：实现 commit（clean / **未提交 N 个文件**）、`src/` 指纹、
判据包 commit、判据包生成器指纹。`REPORT.json` 里对应 `stamps`，另有 `citable`：一条**人话**列表，
说明这组数字为什么不可引用；空列表才允许落盘到提交路径。

两道检查是**分开的**，因为它们问的不是同一个问题：

| 检查 | 问的是 | 失败时 |
| --- | --- | --- |
| 完整性（`STALE`/`SUITE`/`DUP`/`DUPIMPL`/`UNKNOWN`/`MISSING`） | 这些信封配不配被合并 | 不写报告，exit 1 |
| 可引用性（`citable`） | 这份结果能不能当成证据 | 打 `NOT CITABLE`；提交路径不写，exit 1 |

于是：

- 未提交的实现**照样能跑**（`pnpm conformance:ref` / `conformance:py` 不设门槛）——开发时你需要看到自己的数字；
  只是这份报告出不了 `.out/`。
- **判据包自己未提交也拒绝**：裁判也是代码，只钉实现等于没钉。
- **一个旧 commit 不算失败**：已提交的数字会变旧（`corpus` 指纹变了才会被完整性检查拦下），
  但它不会变成谎话；未提交的数字连「旧」都算不上，因为没有可检出的出处。
- 旧缺陷（索引 I-31）是提交 run log；这次的旧做法是**在生成报告的那一刻读 `HEAD`**——
  今天用昨天的数据生成报告，报告就会声称自己属于今天的代码。现在 stamp 是在**采数时**记的，
  生成时另说一句「本次 HEAD 是 X」，两者不一致也不改数据。

`.out/` 是运行日志目录：可再生，因此不提交（索引 I-31，正文与修复在提交 `9682d3d` 里）；
`.out/REPORT-dirty.*` 同样被 git 忽略（`conformance/report-cli.test.mts` 钉住）。
本仓库的 conformance 工具假设**同级 workspace 布局**（`../nobj-conformance`）：单独 clone 时语料侧命令只能
用发布版包，`suite-build` 会明确失败而不是静默用旧生成器。
