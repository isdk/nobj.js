# NObj 一致性测试套件（conformance）

**目的**：证明 NObj 的解析语义是**可实现的规范**，而不是某个代码文件的偶然行为。做法：语料 + 档位（profile）+ **两个互不参考的实现** + 分歧报告。这是 `wiki/license-arch.cn.md` §0.4 的落地：**一致性测试开源，只保护标志名**（不建 TCK 式门禁）。
本套件现属 `@isdk/nobj`（Apache-2.0）。

论文 `wiki/papers-a-pool.cn.md` 的 **A2**（规范 + 工具 + 一致性测试）就建立在这个目录上。

## 目录

| 路径 | 角色 |
|---|---|
| `examples/nobj/*.md` | **规范级示例**（人读 + 机器读），格式见 `examples/nobj/README.md` |
| `conformance/extract-examples.ts` | 示例文件 → 语料；`--check` 供 CI 检查语料是否过期 |
| `conformance/cases/20-doc-examples.json` | **生成物**：来自规范文档的 11 条示例（勿手改） |
| `conformance/cases/10-core-profile.json` | 手写语料 17 条：钉死 `core-0.1` 边界与开放问题（含 4 条探针） |
| `conformance/conformance.test.ts` | **参考实现的主跑法**：语料作为 vitest 用例跑 → `results-nobj-ref.json`（B1 已解：重依赖链在 vite 解析器下可加载） |
| `conformance/run-ts.ts` | CLI 跑法，用于无重依赖的实现副本（`--impl <path> --label <name>`） |
| `conformance/py/nobj_core.py` | **第二实现（Python，仅 `core-0.1`）**，独立编写，未阅读参考实现源码 |
| `conformance/report.ts` | 合并各实现结果 → `REPORT.md` / `REPORT.json` |

## 档位（profile）

- **`core-0.1`**：最小互操作子集。必须有：`Key: value` 行、按缩进的嵌套对象、`- ` 数组（列表项标记后必须有内容）、`- -` 嵌套数组、`string/integer/number/boolean/null` 转换、引号剥离、按缩进的多行字符串续行、CJK 键与值。**已裁决的三条**（见 `OPEN-QUESTIONS.md`）：未声明键**进入结果**（`additionalProperties` 缺省视为 `true`）；`Key:` 空值 = **不写入该键**（不是 `null`，不是 `""`，也不是 JS 的 `undefined`）；行内逗号**不切分**（`Tags: a, b` 得到字符串）。
- **`full`**：`core-0.1` + Markdown 噪音、伪 JSON 噪音、**行内逗号数组**（`options.profile: 'full'` 才开）、隐式对象数组（重复键）、`additionalProperties` **显式声明**与 `patternProperties`、`additionalProperties: false` 的丢键诊断（`options.onDiagnostic`）、空值表达开关（`options.emptyValue`）、严格推断（全有或全无）、`oneOf/anyOf`、`x-sep`、**`skipDirectives`（默认 `$source`）**——契约字段属 `full`，**core 不含任何 ISDK 契约语义**（已裁决 2026-11）。
- `options.profile` 取值与档位 ID 同名：`'core-0.1' | 'full'`，**默认 `'full'`**（引擎行为不变）；runner 把语料的 `profile` 字段直接传进 `options`。

实现**必须声明支持的档位**；未覆盖档位的用例记为 `skipped`，**不算 fail，也不算分歧**。

## 跑一遍

```bash
pnpm run nobj:conformance           # examples:check → 跑 JS 实现 → 跑 Python 实现 → 报告
pnpm run nobj:examples:check        # CI：语料是否与 examples/nobj/ 同步
```

## 当前结果（`conformance/REPORT.md`，生成物）

| 实现 | pass | fail | ungraded | skipped |
|---|---|---|---|---|
| `nobj-ref`（JS，`src/`，本包） | 39 | 0 | 1 | 0 |
| `nobj-py`（Python，`core-0.1`，只读侧） | 23 | 0 | 16 | 17 |

语料 40 条：手写 `core-0.1` 用例（`cases/10-core-profile.json`）+ 规范示例提取（`cases/20-doc-examples.json`）。

**独立编写的 Python 实现在 `core-0.1` 的 23 条可判用例上全部通过，两个实现零分歧**——档位是可实现的。
写侧用例（`kind: render`，共 3 条）目前只对参考实现计分，`nobj-py` 标 `skipped`（它还没写侧），机制是用例里的 `skip_implementations`。

往返性质另有单测：`pnpm -C packages/nobj test`（`test/nobj-roundtrip.test.ts`）对**语料里每条可判的读用例**断言 `parse(stringify(parse(text))) === parse(text)`，**无例外清单**。

### 三条分歧：已裁决并已落地（2026-11）

| 用例 | 裁决 | 状态 |
|---|---|---|
| `core-arr-003` `Tags: coding, typescript` | `core` **不切**，`full` 才切（`options.profile` 门控）→ 期望 `{"Tags":"coding, typescript"}` | ✅ 两侧一致，已计分 |
| `core-obj-003` `Zzz: noise` 未知键 | 未声明键**进结果**；仅显式 `additionalProperties: false` 才丢，并在 `full` 走 `onDiagnostic` | ✅ 两侧一致，已计分（`nobj-py` 已改） |
| `core-obj-004` `A:` 空值 | **不写入该键**；`""`/`null` 只在文本里显式写出时出现；`full` 可用 `options.emptyValue` 换表达 | ✅ 两侧一致，已计分（JS 不再产出值为 `undefined` 的键） |

新增计分用例（`examples/nobj/12`–`23`）：D2 三种位置各一条、空值缺键与显式空值各一条、`additionalProperties: false` + `Diagnostics` 一条、`emptyValue` 三态各一条、写侧 `kind: render` 三条。

裁决的理由、`emptyValue` 四态语义、以及 **D2 的位置限制**（未声明键只在已声明键之后才成独立字段，之前/之间会被丢弃或并入前值——为避免把散文冒号误判成字段而保留的权衡，留待以后）都在 `OPEN-QUESTIONS.md`。

探针（`DIVERGENCE_PROBE`）记录观测、不作判定；三条裁决相关的探针已转计分，**目前只剩 1 条**：`core-scalar-004` `Flag: no` 两个实现都给 `false`，**尚未裁决**是否写进 core。

## 已知的第二份 JS 副本与阻塞项 B1（已解）

解析器目前存在**两份 JS 副本**（S2 之后只剩一处）：

- `programable-prompt-engine/nobj-parse.next.ts`（884 行，可独立加载）
- `packages/ai-tool-agent/src/libs/ai-script/nobj-parse.next.ts`（892 行，**多了 YAML 代码块支持**，是引擎里实际在用的一份）

⚠️ **B1**：引擎那份**无法在包外单独加载**——`import { parseYaml } from './yaml-types'`（目录导入）在 ESM 下不可解析，且 `@isdk/ai-tool` 会拖进带顶层 await 的依赖（`eld`）。所以本套件暂时只能跑独立副本。
这本身就是结论之一：**核心解析器目前不能被独立构建、独立测试、独立发布**——要把它做成 `core` 包，必须先修这两处导入。

## 第二实现的纪律（否则论文与生态都不成立）

1. **不得阅读参考实现源码**后再写；只能读规范文档与语料。（`py/nobj_core.py` 按此规则编写。）
2. 不得复制参考实现的正则或切片算法。
3. **分歧时不得改语料迁就实现**：分歧进 `REPORT.md`，由人裁决后回改 `conformance/OPEN-QUESTIONS.md`、`guides/nobj-parse.cn.md` 与 `examples/nobj/`。
4. 语料是生成物：改 `examples/nobj/`，不改 `cases/20-doc-examples.json`。

## 许可

本包 `@isdk/nobj` 是 **Apache-2.0**（`LICENSE`），本目录与 `examples/nobj/` 的文件头一律 `SPDX-License-Identifier: Apache-2.0`。
本套件最初住在 `@isdk/json-schema-text`（MIT）里，搬过来时**文件头已全部改成 Apache-2.0**（过程记录见 `nobj-extract-plan.cn.md`）。规则只有一条：**包 `license` 字段与文件头必须一致**，不要出现「包写 A、文件头写 B」。
