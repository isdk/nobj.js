# 贡献须知（中文）

## 一致性优先

- 任何实现改动都必须让证据仓的一致性全链通过：`pnpm --filter @isdk/nobj-paper conformance`
  （判据、语料、第二实现在 `@isdk/nobj-paper` 的 `criteria/`；跑法与闸门在它的 `runner/README.md`）。
  本包不带判据，也不依赖判据：发包时不会把语料拖进去，也没人在库这一侧改判据。
- **不得修改语料去迁就实现**。规范级示例与语料都在 `@isdk/nobj-paper` 的 `criteria/`（`examples/nobj/`、`cases/`，
  其中 `cases/20-doc-examples.json` 是 `examples/nobj/` 的生成物）。
- 规范语义变化 = 先改 `@isdk/nobj-paper` 的 `criteria/examples/nobj/` 与裁决（`criteria/OPEN-QUESTIONS.md`），再改实现。
- 工程侧不单设未决清单：`ISSUES.md` 已退役（2026-12-06 账清后删除），每条账连同实测都在**关掉它的那次提交**里，
  `git log --grep="I-<id>" -p` 找回。代码注释与测试里的 `I-<n>` 只是编号，不保证还在任何文件里；编号不复用。

## 排版与静态检查

- `pnpm run style` = `format` + `lint`。
- **prettier 只管文档与数据**：`**/*.{md,json,jsonc,yaml,yml}`（判据在 `.prettierrc.json`，排除项在
  `.prettierignore`，每条都有理由）。
- Markdown 表格用 `prettier-plugin-markdown-table-layout`（`.prettierrc.json` 里 `tableLayout: "fixed"`）。
  这里曾经还放着一份 `prettier-plugin-md-raw-table.mjs` 的拷贝（与 `../mailbox/prettier-plugin-md-raw-table.mjs`
  同源），但 `.prettierrc.json` 早就不再加载它 —— 死拷贝已删，别再复制第二份：要那份行为就用 mailbox 那份。
- `printWidth: 110` 与兄弟包的 80 不同：prettier 在这里唯一会折行的是 md 围栏里的 TS 片段，它们应与
  `src/` 的实际排版一致（~110）。改成 80 会让 README / guides 里的示例跟真实代码长得不一样。
- **不交给 prettier 的东西**：`docs/` 与 `web/`（typedoc 生成物）。判据侧的排除清单（语料 `cases/`、规范示例
  `examples/`、生成报告、运行日志）在 `@isdk/nobj-paper` 的 `.prettierignore` 里 —— 那些文件不在这里，
  改它们就到那一边改，理由也写在那一边。
- **lint 真读 TS**：`eslint.config.mjs` 用 `@antfu/eslint-config`，`src/` 与 `test/` 下的 TS 文件都在射程内
  （旧配置没有 TS parser，对它们是假绿）。层的选择跟 mailbox 一致：
  stylistic、regexp、unicorn、imports、jsonc、yaml、markdown 均关，perfectionist/jsdoc/node/import/e18e
  整组关（理由写在配置里）。`no-console` 按目录分级：`test/` 可以打印（stdout 就是它们的产出），`src/` 不行。
- **故意没人管的只有 TS 排版**：prettier 不碰 TS，stylistic 也关。现有代码是 ~110 列、单引号、无分号的
  一致风格，开任何一边都会先产生几千行纯排版 diff。TS 的正确性由 `pnpm run typecheck` 与 `pnpm run test` 保证。要改排版就先新增一条 TS 排版脚本（现在只有管 md/json 的 `pnpm run format`），单独一次提交，不要把它塞进功能提交。

## 许可与授权（重要）

- 本包采用 **Apache-2.0**；每个源文件需带 `SPDX-License-Identifier: Apache-2.0` 文件头。
- 贡献以 **DCO**（`Signed-off-by:`）证明你有权提交。
- **未来重新授权条款**：贡献即视为授予本包维护者"在后续主版本将本包整体或部分内容转为其他 OSI 许可"的权利（用于"开源上一代"策略，见 `../../programable-prompt-engine/wiki/license-arch.cn.md` §3.1）。此条款必须在接受任何贡献之前生效。
