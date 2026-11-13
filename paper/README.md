# 论文材料与本包同源（A2）

这里放 **A2 论文**（规范 + 参考实现 + 一致性测试 + 第二实现 + 往返性质）的写作材料，与它的 artifact 同仓库，理由只有一个：**审稿人与使用者要能一条命令复现论文里的每个数字**。

| 内容 | 位置 |
|---|---|
| 规范示例（语料来源） | `../examples/nobj/` |
| 语料（生成物） | `../conformance/cases/` |
| 两个实现的原始结果 | 不提交：`../conformance/.out/`（可再生的运行日志；提交过的日志会伪造证据，见 `conformance/ISSUES.md` I-31） |
| 分歧报告（**工程侧**，不是论文主张） | `../conformance/REPORT.md` |
| 读侧理解力基准（论文主证据） | `../bench/model-read/`（协议与 `RESULTS.md`） |
| 写侧解析容错基准（论文主证据） | `../bench/model-write/` |
| 论文正文与图表 | 本目录（`paper.md` / `figures/` / `tables/`） |
| 复现脚本 | `../package.json` 的 `pnpm run conformance` |

**纪律**：论文里出现的每个数字都必须由上面某条命令产出；论文不得先于专利申请提交（见 `../../programable-prompt-engine/wiki/ip/02-arxiv-and-publication-plan.cn.md` 的 A/B 池规则）。
