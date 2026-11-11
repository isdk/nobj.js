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
| `conformance/cases/50-key-normalization.json` | 手写语料 18 条（16 计分 + 2 条 `DIVERGENCE_PROBE`）：键名标签语义（canonical 与 display **都**认、大小写/分隔符/camelCase 归一化、缩写**不**自动展开、短键不偷长键、skip 键仍是边界）+ I-12 探针 |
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

## 三态与结果信封（第三方实现接入协议）

每条用例在一次运行里只能处于三态之一（定义在 `conformance/corpus.ts`，Python 侧镜像在
`py/nobj_core.py` 的 `is_graded()/is_probe()`，两边必须一致 —— `second-impl.test.ts` 检查这件事）：

| 态 | 判据 | 后果 |
|---|---|---|
| **graded** | 有 `expected`（`null` **算**有）且非探针 | 必须断言；不符即 `match: false` |
| **probe** | `expected: "DIVERGENCE_PROBE"` / `probe: true` / `descriptive: true` | 只记录实测值，不判 |
| **skipped** | 实现主动声明不覆盖（档位、kind、未实现的开关值） | 不算 fail、不算分歧，但**必须可见** |

**不许**出现的第四态：把用例静默丢掉。`report.ts` 对 `MISSING`（runner 没报的用例）、
`DUP`（同 id 两行）、`UNKNOWN`（语料里没有的 id）、`SUITE`（套件版本不符）、
`STALE`（指纹与当前语料/源码不符，或没有指纹）**拒绝落盘并 exit 1**；有分歧则落盘并 exit 2。

第三方实现要并入同一张分歧表，只需产出 `conformance/results-<label>.json`：

```jsonc
{
  "impl": "nobj-go",            // 报告里的行名
  "role": "implementation",      // 'reference' = 工程实现；'paper' = 论文实现
  "suite": "nobj-conformance/0.1.0",
  "profiles": ["core-0.1"],      // 声明支持面，未覆盖的档位记 skipped
  "kinds": ["object"],
  "read_only": true,
  "options_supported": { "emptyValue": ["drop"] },  // 不在此表的开关值 → skipped，不接受后忽略
  "stamps": { "corpus": "<sha256>" },               // 见 corpus.ts 的指纹算法（跨语言必须一致）
  "results": [{ "id": "...", "profile": "core-0.1", "title": "...", "expected": ..., "actual": ..., "match": true }]
}
```

## 当前结果（`conformance/REPORT.md`，生成物）

| 实现 | pass | fail | ungraded | skipped |
|---|---|---|---|---|
| `nobj-ref`（JS，`src/`，本包） | 144 | 0 | 3 | 0 |
| `nobj-py`（Python，`core-0.1`，只读侧） | 74 | 0 | 73 | 73 |

语料 147 条 = `core-0.1` 74 条 + `full` 73 条；`60-field-label-grammar.json`（11 条）钉"什么算一个键"，`70-emphasis.json`（14 条）钉强调标记的分层（full 清 markdown 噪音含值 / core 字节原样 / 行中强调是内容 / 非字符串类型先剥包裹），`80-model-output-tolerance.json`（11 条）钉模型输出容错（``` 围栏、伪 JSON 修复、整行引号=字符串、开关映射进 json-repair）。跑法：`pnpm conformance:all`。其中 3 条 `DIVERGENCE_PROBE`（只记录不判，等裁决）：I-12（以 `{` 开头的单行文本是否"先按 JSON 读"写进规范）、显式声明的 `$source` 是否覆盖 `skipDirectives`、bullet 前缀的键形状行是否结束上一个字符串值（`em-011`）。`tol-007` 已按 I-23 裁决转为判定用例（整行引号 = 字符串），**两实现零分歧**。
`full` 档位用例对 `nobj-py` 记 `skipped`（它只实现 `core-0.1`）。

**独立编写的 Python 实现在 `core-0.1` 的 73 条可判用例上全部通过，两个实现零分歧**（`em-005`/`tol-005`/`tol-006` 三条探针已按 I-21 方案 A 转为判定用例，Python core 的标签语法也按"语法档位无关"补齐）。
