# 贡献须知（中文）

## 一致性优先

- 任何实现改动都必须让 `pnpm run conformance` 通过（本仓库 `conformance/README.md`；判据与语料在 `@isdk/nobj-conformance`）。
- **不得修改语料去迁就实现**。规范级示例在 `@isdk/nobj-conformance` 的 `examples/nobj/`，语料 `cases/20-doc-examples.json` 是生成物。
- 规范语义变化 = 先改 `@isdk/nobj-conformance` 的 `examples/nobj/` 与规范文档，再改实现。

## 排版与静态检查

- `pnpm run style` = `format` + `lint`。
- **prettier 只管文档与数据**：`**/*.{md,json,jsonc,yaml,yml}`（判据在 `.prettierrc.json`，排除项在
  `.prettierignore`，每条都有理由）。
- Markdown 表格**不做列宽对齐**：`prettier-plugin-md-raw-table.mjs` 让表格按原文输出。否则一个长说明格
  会把整张表每一行都补成同样宽的长尾空格，`--write` 一次之后 diff 全是空格、逐字推敲过的正文被冲散。
  这份插件与 `../mailbox/prettier-plugin-md-raw-table.mjs` 是同一实现的两份拷贝（插件路径按 config 所在
  目录解析，各包独立发包）——**改一处要同步另一处**。
- `printWidth: 110` 与兄弟包的 80 不同：prettier 在这里唯一会折行的是 md 围栏里的 TS 片段，它们应与
  `src/` 的实际排版一致（~110）。改成 80 会让 README / guides 里的示例跟真实代码长得不一样。
- **不交给 prettier 的东西**：`examples/`（`extract-examples.ts` 的输入，围栏里的 JSON 会被压成一行 →
  等于改判据本身）、`@isdk/nobj-conformance` 的 `cases/`（手排判据，缩进各文件不一，重排会淹没“改了哪条”）、
  `conformance/REPORT.*`（生成物）与 `conformance/.out/`（运行日志，已被 git 忽略，见 I-31）、`bench/**/out/`（基准原始证据）。
- **lint 现在真读 TS**：`eslint.config.mjs` 用 `@antfu/eslint-config`，src / test / conformance / bench
  下的 72 个 TS 文件都在射程内（旧配置没有 TS parser，对它们是假绿）。层的选择跟 mailbox 一致：
  stylistic、regexp、unicorn、imports、jsonc、yaml、markdown 均关，perfectionist/jsdoc/node/import/e18e
  整组关（理由写在配置里）。`no-console` 按目录分级：bench/conformance/test 可以打印（stdout 就是它们的
  产出），`src/` 不行。
- **故意没人管的只有 TS 排版**：prettier 不碰 TS，stylistic 也关。现有代码是 ~110 列、单引号、无分号的
  一致风格，开任何一边都会先产生几千行纯排版 diff。TS 的正确性由 `pnpm run typecheck`（含 bench）
  与 `pnpm run test` 保证。要改排版就先新增一条 TS 排版脚本（现在只有管 md/json 的 `pnpm run format`），单独一次提交，不要把它塞进功能提交。

## 许可与授权（重要）

- 本包采用 **Apache-2.0**；每个源文件需带 `SPDX-License-Identifier: Apache-2.0` 文件头。
- 贡献以 **DCO**（`Signed-off-by:`）证明你有权提交。
- **未来重新授权条款**：贡献即视为授予本包维护者"在后续主版本将本包整体或部分内容转为其他 OSI 许可"的权利（用于"开源上一代"策略，见 `../../programable-prompt-engine/wiki/license-arch.cn.md` §3.1）。此条款必须在接受任何贡献之前生效。
