# 一致性测试：这一侧是工程实现，判据在 `@isdk/nobj-conformance`

**判据、语料、档位定义、报告生成器、接入协议、第二实现（Python）都在另一个包/另一个仓库**：
`@isdk/nobj-conformance`（同级目录 `../nobj-conformance`，见它的 `README.md`）。
拆分理由与文件清单在那边；这里只写这一侧剩什么。

## 这一侧的东西

| 路径 | 角色 |
|---|---|
| `conformance/ISSUES.md` | **只记未决项** + 「已结 → 提交」索引：修好的缺陷从账本删掉，证据在修它的那次提交注释里。判据侧的裁决账本在套件包的 `OPEN-QUESTIONS.md` |
| `conformance/conformance.test.ts` | **工程实现的主跑法**：语料作为 vitest 用例逐条断言 → 信封写入 `conformance/.out/` |
| `conformance/run-ref.ts` | 工程实现的跑法封装：在进程内跑 `src/`，产出结果信封 |
| `conformance/stamps.ts` | 给**实现**打指纹：`src/` 内容指纹 + 依赖解析版本（语料指纹由套件提供） |
| `conformance/report-cli.ts` | 合并两侧信封 → 写本仓库的 `conformance/REPORT.md` / `REPORT.json`（报告的所有者在这里） |
| `conformance/suite-build.mts` | 判据包的**新鲜度**闸门：`src/` 比 `dist/` 新就重建；只有发布版 `dist/` 就不动；两边都没有就硬失败（索引 I-37） |
| `conformance/report.test.ts` | 报告语义闸门（完整性、列和、分歧定义、探针不计数） |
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
pnpm run conformance:report  # 只重新合并报告（会做完整性检查）
pnpm run conformance:validate # 只校验语料本身（套件包）
pnpm run conformance:stats   # 语料分布（套件包）
pnpm run conformance:suite   # 只跑套件包自己的测试
pnpm run examples:check      # CI：语料是否与规范示例同步（套件包）
```

`.out/` 是运行日志目录：可再生，因此不提交（索引 I-31，正文与修复在提交 `9682d3d` 里）。
本仓库的 conformance 工具假设**同级 workspace 布局**（`../nobj-conformance`）：单独 clone 时语料侧命令只能
用发布版包，`suite-build` 会明确失败而不是静默用旧生成器。
