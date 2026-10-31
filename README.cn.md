# @isdk/nobj

**用 Schema 引导，把自然语言 / 松散结构的文本解析成对象**。方向与 `@isdk/json-schema-text`（结构 → 文本）相反。

许可：**Apache-2.0**（`LICENSE`）。每个源文件带 `SPDX-License-Identifier: Apache-2.0`。

> **当前状态：骨架（S1）。**实现尚未从 `@isdk/ai-tool-agent` 搬入，`src/index.ts` 是占位符。
> 迁移计划：`packages/ai-tool-agent/nobj-extract-plan.cn.md`。**暂不发布 npm**（发包即公开，须在首次专利申请之后）。

## 一致性档位（profile）

- **`core-0.1`**：最小互操作子集。`Key: value` 行、按缩进的嵌套对象、`- ` 数组、`- -` 嵌套数组、标量转换（`string/integer/number/boolean/null`）、引号剥离、按缩进的多行字符串续行、CJK 键值。
- **`full`**：`core-0.1` + Markdown 噪音、伪 JSON 噪音、行内逗号数组、隐式对象数组、`additionalProperties`/`patternProperties`、严格推断、`oneOf/anyOf`、`x-sep`、**`skipDirectives`（`$source` 等契约字段属此档，不属 core）**。

实现必须声明档位；未覆盖档位的用例记 `skipped`，不算失败。

## 一致性测试

```bash
pnpm install                 # 首次
pnpm run conformance         # 语料检查 → 参考实现(vitest) → Python 第二实现 → 分歧报告
```

- 规范级示例（人读 + 机器读）：`examples/nobj/`
- 语料（生成物，勿手改）：`conformance/cases/`
- 参考实现跑法：`conformance/conformance.test.ts`（在 vitest 下加载，绕开独立 tsx 加载的依赖链问题）
- 第二实现（独立编写、未读参考实现源码）：`conformance/py/nobj_core.py`
- 报告：`conformance/REPORT.md`

## 与论文的关系

A2 论文（规范 + 参考实现 + 一致性测试 + 两个独立实现 + 往返性质）的写作材料放 `paper/`，artifact 就是本包：论文里每个数字都必须由上面的命令产出。
