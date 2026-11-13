# NObj 一致性测试套件（conformance）

**目的**：证明 NObj 的解析语义是**可实现的规范**，而不是某个代码文件的偶然行为。做法：语料 + 档位（profile）+ **两个互不参考的实现** + 分歧报告。这是 `../../programable-prompt-engine/wiki/license-arch.cn.md` §0.4 的落地：**一致性测试开源，只保护标志名**（不建 TCK 式门禁）。
本套件现属 `@isdk/nobj`（Apache-2.0）。

**这里的东西不是论文主张。** 论文（`paper/README.md`）测的是模型行为：C1 读、C2 输出约束的撤除、C3 键名松紧。
本目录评的是**实现**：语料 + 档位 + 两个互不参考的实现 + 分歧报告。两者的分母不同（本目录一次也没有评过模型），
报告里的数字**不要**引成"格式对模型更好"的证据。第二实现 `conformance/py/nobj_core.py`（报告里 `role: core`）
的价值是**探测规格过拟合**：它按档位文本实现，不参照 JS，所以规格里没写的东西会在两边行为上分开（I-32 就是这么照出来的）。

**本文不写数字。**用例数、档位分布、探针数、分歧数都在生成物 `conformance/REPORT.md` / `REPORT.json` 里，分布明细跑 `pnpm conformance:stats`。手抄数字当年怎么失真的记在 `conformance/ISSUES.md` 的 I-30（当时文档写 11 条而文件里是 23 条、README 写 core 76 / full 71 而语料是 79/75）；现在由 `conformance/docs-hygiene.test.ts` 钉住。

## 目录

| 路径 | 角色 |
|---|---|
| `examples/nobj/*.md` | **规范级示例**（人读 + 机器读），格式见 `examples/nobj/README.md` |
| `conformance/extract-examples.ts` | 示例文件 → 语料；`--check` 供 CI 检查语料是否过期 |
| `conformance/cases/20-doc-examples.json` | **生成物**：来自规范示例文件（勿手改，改示例再 `pnpm run examples`） |
| `conformance/cases/10-core-profile.json` | 手写：`core-0.1` 边界与已裁决的开放问题（D1–D3、D5） |
| `conformance/cases/30-cjk.json` | 手写：CJK 键/值、全角冒号、CJK 布尔词、CJK 值内分隔符（D6/D7） |
| `conformance/cases/40-profile-rulings.json` | 手写：档位裁决的对照钉（D4/D5/D6） |
| `conformance/cases/50-key-normalization.json` | 手写：键名标签语义 —— canonical 与 display **都**认、大小写/分隔符/camelCase 归一化、缩写**不**自动展开、短键不偷长键、skip 键仍是边界、JSON 通道优先（I-12） |
| `conformance/cases/60-field-label-grammar.json` | 手写：什么算一个键 —— bullet/编号前缀、粗体标签、同行剩余文本不得再当键位 |
| `conformance/cases/70-emphasis.json` | 手写：强调标记的分层 —— full 清 markdown 噪音（含值）/ core 字节原样 / 行中强调是内容 / 非字符串类型先剥包裹 / 声明键结束前值（D9） |
| `conformance/cases/80-model-output-tolerance.json` | 手写：模型输出容错 —— ``` 围栏、伪 JSON 修复、整行引号=字符串、开关映射进 json-repair |
| `conformance/corpus.ts` | 语料的**唯一读法**：加载、`x-sep` 复活、graded/probe 三态、开关定义域（`OPTION_DOMAINS`）、语料/源码指纹、`canonical()/caseMatches()` 比较语义、`validateCorpus()` |
| `conformance/validate.ts` / `validate.test.ts` | `pnpm conformance:validate`：拼错的开关名、越界的开关值、没断言的用例、没 `ruling` 的探针、`full` 专属字段出现在 core 用例、语料文件头过期 |
| `conformance/stats.ts` | `pnpm conformance:stats`：条数/档位/类型/探针分布与 CJK 定义（文档里的数字必须由它产出） |
| `conformance/conformance.test.ts` | **工程实现的主跑法**：语料作为 vitest 用例逐条断言 → 信封写入 `conformance/.out/` |
| `conformance/run-ref.ts` / `run-py.ts` | 两个实现的**跑法封装**：`refEnvelope()` 在进程内跑 `src/`，`pyEnvelope()` 现场 `python3 … --stdout`；`OUT_DIR = conformance/.out/` |
| `conformance/run-logs.test.ts` | 闸门：run log 不得被 `git` 跟踪、必须落在忽略目录、判第二实现的测试必须**执行**它而不是读文件（I-31） |
| `conformance/py/nobj_core.py` | **第二实现（Python，仅 `core-0.1`）**，独立编写；只跟随裁决，不跟随 JS 行为 |
| `conformance/second-impl.test.ts` | 第二实现的语义闸门：三态判定与 JS 侧一致、未实现的开关值必须显式 skip、core 判定用例全覆盖（数据源 = 现场执行的信封） |
| `conformance/report.ts` / `report.test.ts` | 合并 `conformance/.out/` 里的信封 → `REPORT.md` / `REPORT.json`；完整性检查与列和断言 |
| `conformance/docs-hygiene.test.ts` | 文档闸门：文档里的命令必须存在、路径必须存在、一致性数字不得手抄、记账条目必须标时间片 |

## 档位（profile）

- **`core-0.1`**：最小互操作子集。必须有：`Key: value` 行、按缩进的嵌套对象、`- ` 数组（列表项标记后必须有内容）、`- -` 嵌套数组、`string/integer/number/boolean/null` 转换、引号剥离、按缩进的多行字符串续行、CJK 键与值。**已裁决的三条**（见 `OPEN-QUESTIONS.md`）：未声明键**进入结果**（`additionalProperties` 缺省视为 `true`）；`Key:` 空值 = **不写入该键**（不是 `null`，不是 `""`，也不是 JS 的 `undefined`）；行内逗号**不切分**（`Tags: a, b` 得到字符串）。
- **`full`**：`core-0.1` + Markdown 噪音、伪 JSON 噪音、**行内逗号数组**（`options.profile: 'full'` 才开）、隐式对象数组（重复键）、`additionalProperties` **显式声明**与 `patternProperties`、`additionalProperties: false` 的丢键诊断（`options.onDiagnostic`）、空值表达开关（`options.emptyValue`）、严格推断（全有或全无）、`oneOf/anyOf`、`x-sep`、**`skipDirectives`（默认 `$source`）**——契约字段属 `full`，**core 不含任何 ISDK 契约语义**（已裁决 2026-11）。
- `options.profile` 取值与档位 ID 同名：`'core-0.1' | 'full'`，**默认 `'full'`**（引擎行为不变）；runner 把语料的 `profile` 字段直接传进 `options`。

实现**必须声明支持的档位**；未覆盖档位的用例记为 `skipped`，**不算 fail，也不算分歧**。

## 跑一遍

```bash
pnpm run conformance         # 示例→语料同步检查 → JS 实现 → Python 实现 → 报告（工程口径的全链）
pnpm run conformance:all     # 同上但跳过语料生成检查：改完 src/ 后最快的一次全跑
pnpm run conformance:ref     # 只跑工程实现 → conformance/.out/results-nobj-ref.json
pnpm run conformance:py      # 只跑第二实现 → conformance/.out/results-nobj-py.json
pnpm run conformance:report  # 只重新合并报告（会做完整性检查）
pnpm run conformance:validate # 只校验语料本身（不跑实现）
pnpm run conformance:stats   # 语料分布：条数、档位、类型、探针、CJK 定义、指纹
pnpm run examples:check      # CI：语料是否与 examples/nobj/ 同步
```

## 三态与结果信封（第三方实现接入协议）

每条用例在一次运行里只能处于三态之一（定义在 `conformance/corpus.ts`，Python 侧镜像在
`py/nobj_core.py` 的 `is_graded()/is_probe()`，两边必须一致 —— `second-impl.test.ts` 检查这件事）：

| 态 | 判据 | 后果 |
|---|---|---|
| **graded** | 有 `expected`（`null` **算**有）且非探针 | 必须断言；不符即 `match: false` |
| **probe** | `expected: "DIVERGENCE_PROBE"` / `probe: true` / `descriptive: true` | 只记录实测值，不判 |
| **skipped** | 实现主动声明不覆盖（档位、kind、未实现的开关值） | 不算 fail、不算分歧，但**必须可见** |

**未判探针上两套实现给出不同实际值，不算 divergence。** 报告把它单列成
`## Open disagreements — unadjudicated, not failures`，退出码不变：语料没有答案时，两套实现各自猜
是**缺裁决**（记进 `ISSUES.md` / `OPEN-QUESTIONS.md`），不是实现判错；把两者压进同一个数，开探针就
像开回归。"双方都判分"的分母也只数判分的用例，探针不混进去。

**不许**出现的第四态：把用例静默丢掉。`report.ts` 对 `MISSING`（runner 没报的用例）、
`DUP`（同 id 两行）、`UNKNOWN`（语料里没有的 id）、`SUITE`（套件版本不符）、
`STALE`（指纹与当前语料/源码不符，或没有指纹）**拒绝落盘并 exit 1**；有分歧则落盘并 exit 2。

**运行日志不是证据。**信封落在 `conformance/.out/`，不提交：提交过的 run log 是一张判定截图，
实现坏了它还能让测试全绿（I-31）。要提交的只有带指纹的 `REPORT.md` / `REPORT.json`。

第三方实现要并入同一张分歧表，只需把信封产出到 `conformance/.out/results-<label>.json`（该目录被 git 忽略）：

```jsonc
{
  "impl": "nobj-go",            // 报告里的行名
  "role": "implementation",      // 'reference' = 工程实现；'core' = 按档位文本独立实现的核心档实现
                               //（不是论文主张的证据；见上文）
  "suite": "nobj-conformance/0.1.0",
  "profiles": ["core-0.1"],      // 声明支持面，未覆盖的档位记 skipped
  "kinds": ["object"],
  "read_only": true,
  "options_supported": { "emptyValue": ["drop"] },  // 不在此表的开关值 → skipped，不接受后忽略
  "stamps": { "corpus": "<sha256>" },               // 见 corpus.ts 的指纹算法（跨语言必须一致）
  "results": [{ "id": "...", "profile": "core-0.1", "title": "...", "expected": ..., "actual": ..., "match": true }]
}
```

## 当前结果：看 `conformance/REPORT.md`（生成物），不看这里

报告把三件事分开报，因为三个**分母不同**（这是之前"74/0/73/73 = 147"这类假数字的根源）：

- **engineering conformance** —— 工程实现 `nobj-ref` 在**全部**判定用例上的通过数（含 `full`）。
- **core-profile independence** —— 按档位文本独立实现的核心档实现 `nobj-py` 在它**声明支持**的判定用例上的通过数，并列出未覆盖数及其原因。这是规格能不能脱离 JS 被实现的证据，不是论文主张的证据。
- **cross-implementation agreement** —— 两个实现**都**判定的那个交集上的分歧数，并给出交集占判定用例的比例。
  只有这一项是"两个独立实现互相印证"的证据；另两项是单实现证据。

报告还会写明：语料指纹、套件版本、实现依赖版本、每行列和是否等于用例数，以及未裁决的探针清单。
完整性不过（`STALE`/`SUITE`/`DUP`/`UNKNOWN`/`MISSING`）就不落盘并 exit 1 —— 一个错的报告比没有报告更坏。

`full` 档位用例对 `nobj-py` 记 `skipped`（它只实现 `core-0.1`），`skipped` 与 `ungraded` 在表里互斥，
列和必须等于用例数（`report.test.ts` 钉住）。
