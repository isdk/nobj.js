<!-- SPDX-License-Identifier: Apache-2.0 -->

# ISSUES —— 只记**未决**的事

修好的、裁决过的、测过的都不留在这里：证据在提交里，`git log --grep='I-14' -p -- ISSUES.md`
会把当时的账连同代码一起翻出来。这里只有未决条目——没裁决的语义、暂不改代码的观察、
以及约束以后工作的实测结论。

代码注释与测试里出现的 `I-xx` 可能指一条已经不在这里的账：那只是编号，含义按上面的命令找回。
判据（证据仓 `@isdk/nobj-paper` 的 `criteria/`）**不引**这里的编号——`validateCorpus()` 拒绝，
判据只引 `examples/`、`criteria/OPEN-QUESTIONS.md` 的裁决与用例 id。

编号不复用：新条目取历史里出现过的最大编号 +1（`git log -S 'I-<n>' -- ISSUES.md` 查得回旧号用没用过）。

## I-48（2026-12-05：`emptyValue: 'byType'` 在伪 JSON 档给不出按类型的形状；已提上游 isdk/json-repair.js#6）

**怎么复现**：`profile:'full'`，`emptyValue:'byType'`，schema `{ S: string, L: array<string> }`。

| 输入 | 行通道（`pseudoJson:'off'`） | 伪 JSON 档（`pseudoJson:'repair'`） |
| --- | --- | --- |
| `S:\nL:` | `{ S: "", L: [] }` | — |
| `{ S:, L: }` | — | `{ S: "", L: "" }` |

**为什么现在还不等**：`byType` 要的是**声明类型**暗示的空的形状（`string`→`""`、`array`→`[]`、`object`→`{}`、
`boolean`/`number` 按 drop），而依赖那把开关（`emptyValue: 'keep'|'drop'|'null'`）是**整篇文档一个设置**，
per-member 的答案只有拿着 Schema 的一方给得出。

**缺的只是名字**：库内部已经记下每个被留空的成员——`EmptyMember { path, key, created }`
（`json-repair/src/parser.ts:45`），并随候选一路带到 `settleEmptyMembers()`；但公开的 `RepairResult`
（`src/types.ts:456`）不返回它，实测 `r.emptyMembers === undefined`。上游 issue 要的就是这一行。

**今天的 interim（已钉，不藏）**：`REPAIR_EMPTY_VALUE` 把 `byType` 映射成 `'keep'`（三者里不丢信息的那个），
行通道保留按类型形状。这一半**不进语料、不进论文**，只有 `test/nobj-empty-value-channels.test.ts` 把它
钉成"已知 interim"。上游给了列表之后：NObj 在 repair 返回之后按 `path` 自己定形状（不损失信息，因为库
说了是哪个成员被留空），再补语料、重导证据。

## I-49（2026-12-05 实测：写到一半断掉的 JSON 根本到不了伪 JSON 档，`dangling` 那半边够不着）

**怎么复现**：`profile:'full'`，`pseudoJson:'repair'`，输入 `{ A: x, B:`（被 max tokens 截断的典型形状）。

- NObj：`{}`，`onDiagnostic` 一条不报。
- 直接问库（`jsonRepairResult('{ A: x, B:', schema, { dangling:true, emptyValue:'null' })`）：
  `{ A: "x", B: null }`，并带 flag `truncated-candidate`。

**为什么**：门是 `isJsonObjectText()`（`src/nobj-parse.ts` 里 `isJsonObjectText` / `stripChatterEdges`），要求文本
——或去掉外壳之后的正文——**两端**都是括号。截断的正文右端没有闭括号，于是 NObj 不 ask，直接走行通道，
而行通道认不出一行 `{ A: x, B:` 里的字段。结果：`REPAIR_BASE.dangling: true` 只在"括号闭合、多一个逗号或
空成员"这类形状上真的生效，截断那一半够不着。

**未决两问**（要先裁决再动代码）：

1. 门在 `dangling` 开着时是否该接受"只有开括号"的正文——这是 `dangling` 的既有语义，还是要一把新开关？
2. 走到行通道而一个字段都没认出来（`{}`）时该不该有记录：今天静默，读起来像"这份输出里没有我们要的字段"，
   实际是"这份输出被切断了"。

语料里今天没有任何"括号没闭上"的用例（实测：0 条），所以这件事既没被裁决也没被钉住。
