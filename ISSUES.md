<!-- SPDX-License-Identifier: Apache-2.0 -->

# ISSUES —— 只记**未决**的事

修好的、裁决过的、测过的都不留在这里：证据在提交里，`git log --grep='I-14' -p -- ISSUES.md`
会把当时的账连同代码一起翻出来。这里只有未决条目——没裁决的语义、暂不改代码的观察、
以及约束以后工作的实测结论。

代码注释与测试里出现的 `I-xx` 可能指一条已经不在这里的账：那只是编号，含义按上面的命令找回。
判据（证据仓 `@isdk/nobj-paper` 的 `criteria/`）**不引**这里的编号——`validateCorpus()` 拒绝，
判据只引 `examples/`、`criteria/OPEN-QUESTIONS.md` 的裁决与用例 id。

编号不复用：新条目取历史里出现过的最大编号 +1（`git log -S 'I-<n>' -- ISSUES.md` 查得回旧号用没用过）。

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

## I-50（2026-12-06 实测：已发布的 `@isdk/json-repair@0.3.0` 没有这两把开关，NObj 会静默降级）

D26 与 D27 都站在依赖的两把开关上：`RepairOptions.emptyValue`（怎么定形状）与
`RepairResult.emptyMembers`（它定了哪几个）。这两个都在 `0.3.0` 的**源码**里，但**不在 npm 上那个 `0.3.0`**
里——发布 commit 之后还有未推送的修复。

**实测**（临时装 registry 上的 `0.3.0`）：

| 传入 | 结果 |
| --- | --- |
| `{}` | `{A:'x',B:''}`，`emptyMembers` 不存在，flags 空 |
| `{emptyValue:'drop'}` | 同上——**开关被无视，不报错、也没有 flag** |
| `{emptyValue:'null'}` | 同上 |

于是装到 registry 版 `0.3.0` 的 NObj：`emptyValue` 在伪 JSON 档失效（回到"一律 `""`"），
`byType` 那一半也退回不等——**没有任何声音**。`package.json` 里是 `workspace:^`，发布时会换成 `^0.3.0`，
正好把这一版圈进来。

**要做的**：依赖把 0.3.0 的修复发成一个新版本（0.3.1 或 0.4.0，由它定），NObj 这边把下限抬上去；
在那之前 `test/nobj-empty-value-channels.test.ts` 最后一条是踩线用的——它直接问依赖要
`empty-value-dropped` 与 `emptyMembers`，装上 registry 版就红。
