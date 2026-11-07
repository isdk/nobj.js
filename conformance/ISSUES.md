<!-- SPDX-License-Identifier: Apache-2.0 -->

# 待裁决 issue（2026-11-07 实测记录，供 review）

**状态（同日处理）**：I-1/I-2/I-3/I-5 已修并裁决（见 `OPEN-QUESTIONS.md` 的 D4–D8）；I-4 是决定，不是 bug；I-6 是新发现的小工具问题。下面保留原始记录，因为论文需要「发现 → 裁决 → 回归」的时间线。

处理后的实测（同一矩阵，`profile` 显式传递）：

| 输入 | schema | profile | 改前 | 改后 |
|---|---|---|---|---|
| `Flag: no` | `type: boolean` | `full` | `false` | `false` |
| `Flag: no` | `type: boolean` | `core-0.1` | `false` | `{"Flag":"no"}`（D4） |
| `Flag: 启用` | `type: boolean` | `full` | `"启用"` | `true`（D4） |
| `N: 0644` | 未声明类型 | `core-0.1` | `644` | `"0644"`（D5） |
| `N: 0644` | 未声明类型 | `full` | `644` | `644` |
| `A: 1\nB: 2` | `undefined` | `full` | `"A: 1\nB: 2"` | `{"A":1,"B":2}`（D5） |
| `- a\n- b` | `{}` | `full` | `"- a\n- b"` | `["a","b"]`（D5） |
| `A: 1\nB: 2` | `{}` | `core-0.1` | `{"A":1,"B":2}` | `"A: 1\nB: 2"`（D5） |

复现方法：临时写一个 `test/*.probe.test.ts` 调 `NObjParseNext`/`stringifyNObj`，跑 `npx vitest run <该文件>`（`tsx` 加载不了重依赖链，见 `README.md` 的 B1）。

## I-1 ✅已裁决（D4） `core-0.1` 的布尔词典只有英文 —— 与「CJK 键与值」主张冲突

`src/nobj-parse.ts:592-601`：真值词典 `true|yes|y|on|ok`，假值词典 `false|no|off`。实测：

| 输入 | schema | 结果 |
|---|---|---|
| `Flag: no` | `type: boolean` | `{"Flag":false}` |
| `Flag: no` | `type: string` | `{"Flag":"no"}` ← **schema 引导生效，不跟 YAML 一样乱转** |
| `Answer: 是` / `Answer: 否` / `Answer: 启用` | `type: boolean` | **原样字符串** `"是"` / `"否"` / `"启用"` |

后果：一个宣称支持 CJK 的 core，对中文模型最常见的布尔写法（`是/否/启用/禁用/有/无`）产出**类型违例**，由契约层报错。这正是愿景文档（`natural-language-object.cn.md`）里「动词归一化词典」要解决的东西，但它**不在 core 里**。

未决探针 `core-scalar-004`（`Flag: no` → 两个实现都给 `false`，是否写进 core）与此同源。

建议裁决方向（三选一，review 时定）：
1. `core` 保持英文词典，**把 CJK 布尔词明确划到 `full`**（规范里写明，语料钉住）；
2. `core` 加 CJK 布尔词（对第三方实现负担小，但要定义词表与语言判定）；
3. `core` 取消一切"猜测式"布尔词典，只认 `true/false`，其余交契约层报违例（最保守，也最可移植）。

## I-2 ✅已裁决（D5） 「无 schema 的推断模式」文档、实现、语料三者不一致

README 写：「Passing `undefined` or `{}` as `schema` is the "infer it from the text" loose mode」。实测（`profile: 'full'`）：

| 输入 | `schema` | 结果 |
|---|---|---|
| `A: 1\nB: 2` | `{}` | `{"A":1,"B":2}` ✅ 推断为对象 |
| `A: 1\nB: 2` | `{type:'object'}` | `{"A":1,"B":2}` ✅ |
| `A: 1\nB: 2` | **`undefined`** | `"A: 1\nB: 2"` ❌ **完全不推断**，返回原文字符串 |
| `- a\n- b` | `{}` | `"- a\n- b"` ❌ **数组不推断**（对象推、数组不推，行为不对称） |
| `- a\n- b` | `{type:'array'}` | `["a","b"]` ✅ |

并且：`conformance/cases/*.json` 里 **40 条用例全部带 `schema`**（`grep -c '"schema"'` = 17 + 23）——**无 schema 模式在一致性语料里是零覆盖**。这条模式还是 `examples/nobj/02-infer-object.md`、`03-infer-fallback.md` 的主题，说明它重要，但语料没钉住。

要做：规范里写清「哪些 schema 形状触发推断」（`undefined` / `{}` / `{type:'object'}` / `{type:'array'}` 各是什么行为，是否对称），再补语料。

## I-3 ✅已修（D5 顺带） 无 schema 模式下往返性质**被破坏**（论文措辞必须限定）

```
{ "Name": "Alice" }  --parse(no schema)-->  {"Name":"Alice"}
                     --stringify(no schema)--> "Name: Alice"
                     --parse(no schema)-->  "Name: Alice"     ← 与第一跳不相等，BROKEN
```

`test/nobj-roundtrip.test.ts` 断言的是语料里的可判用例，而语料全带 schema，所以「**无例外清单**」这句话的真实范围是 **schema-guided 用例**。论文与 README 都必须限定措辞，否则会被这条反例直接打穿。

**处理后的状态**：`undefined` ≡ `{}` 修好后，宽松模式重新获得不动点；语料里现含 8 条无约束 schema 的读用例，往返测试从 36 条变 **85 条**（`npx vitest run test/nobj-roundtrip.test.ts`）。措辞仍要写明覆盖范围：「语料里每条可判的读用例（85 条，含宽松模式）」。

## I-4 第二实现（Python）的处置：冻结，不维护

决定：**不长期维护 `conformance/py/nobj_core.py`**。它作为论文 artifact 的证据存在，按 commit 冻结；论文里写明"按 `<commit>` 固定，不再跟进规范变更"。

理由与代价要说清（论文里必须写）：
- **不主张语言无关性**，只主张**实现独立性**，且独立性是程序性的（作者同一个人，纪律是"未读参考实现源码、不复制正则与切片算法"）；
- 补一个便宜的独立性证据：对两份代码跑重复代码检测（`jscpd` 之类）并把结果写进 `REPORT.md`；
- 若要 TS 侧第二实现，正确做法是**零依赖的 `nobj-core`**（不得 import `@isdk/ai-tool` / `@isdk/json-repair`）——这顺带解掉 B1（核心解析器目前无法独立构建/测试/发布）。

## I-5 ✅已补 CJK 语料的 CJK 覆盖太薄

40 条里含 CJK 的只有 2 条，而 core 的宣称里明确写着「CJK keys and values」。要么补到 ≥30 条，要么把该宣称降级。

**处理后的状态**：`30-cjk.json` 新增 33 条（core 23 / full 10），语料中 CJK 相关用例 **2 → 38**；扩展过程本身跑出两条真规范空缺（D7 全角冒号、D8 重复键）。

## I-6 （新）`report.ts` 的计数器口径重叠

`REPORT.md` 表里 `ungraded` 把「因档位被 skip 的用例」也算了一遍：`nobj-py` 行显示 `52 pass / 0 fail / 36 ungraded / 36 skipped`，四个数相加 ≠ 88。不是数据错，是列名误导 —— 论文里引这张表之前要么修 `report.ts`（skip 与 ungraded 互斥计数），要么在表脚注写清口径。
