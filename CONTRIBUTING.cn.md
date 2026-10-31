# 贡献须知（中文）

## 一致性优先

- 任何实现改动都必须让 `pnpm run conformance` 通过（`conformance/README.md`）。
- **不得修改语料去迁就实现**。规范级示例在 `examples/nobj/`，语料 `conformance/cases/20-doc-examples.json` 是生成物。
- 规范语义变化 = 先改 `examples/nobj/` 与规范文档，再改实现。

## 许可与授权（重要）

- 本包采用 **Apache-2.0**；每个源文件需带 `SPDX-License-Identifier: Apache-2.0` 文件头。
- 贡献以 **DCO**（`Signed-off-by:`）证明你有权提交。
- **未来重新授权条款**：贡献即视为授予本包维护者"在后续主版本将本包整体或部分内容转为其他 OSI 许可"的权利（用于"开源上一代"策略，见 `wiki/license-arch.cn.md` §3.1）。此条款必须在接受任何贡献之前生效。
