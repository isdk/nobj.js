<!-- SPDX-License-Identifier: Apache-2.0 -->

# ISSUES —— 只记**未决**的事

修好的、裁决过的、测过的都不留在这里：证据在提交里，`git log --grep='I-14' -p -- ISSUES.md`
会把当时的账连同代码一起翻出来。这里只有未决条目——没裁决的语义、暂不改代码的观察、
以及约束以后工作的实测结论。

代码注释与测试里出现的 `I-xx` 可能指一条已经不在这里的账：那只是编号，含义按上面的命令找回。
判据（证据仓 `@isdk/nobj-paper` 的 `criteria/`）**不引**这里的编号——`validateCorpus()` 拒绝，
判据只引 `examples/`、`criteria/OPEN-QUESTIONS.md` 的裁决与用例 id。

编号不复用：新条目取历史里出现过的最大编号 +1（`git log -S 'I-<n>' -- ISSUES.md` 查得回旧号用没用过）。

## I-46（2026-12-05 实测：`emptyValue` 只管一条通道；已提上游 isdk/json-repair.js#3）同一个空值，一边丢键、一边给空串

**怎么复现**：`profile:'full'`，schema `{ type:'object', properties:{ V:{} } }`。

| `emptyValue` | 行通道 `V:` | 伪 JSON 通道 `{ "V": }` |
| --- | --- | --- |
| `'drop'`（默认） | `{}`（键不见） | `{ V: "" }` |
| `'null'` | `{ V: null }` | `{ V: "" }` |
| `'raw'` | `{ V: "" }` | `{ V: "" }` |
| `'by-type'` | `{}` | `{ V: "" }` |

（`V` 声明成 `string` 时 `'null'` 也给 `{}`——契约不允许 null 就不造 null；`string|null` 时才给 `null`。）

**为什么算缺陷**：`emptyValue` 是 NObj 的开关，不是档位常量，而伪 JSON 通道当它是空气。契约写“空值丢”，
模型把字段写成 `{ "V": }` 时空值就回来了 —— 与 I-25 / I-41 / I-44 / I-45 同族：通道决定语义。

**为什么不在 NObj 后处理**：空值是库**造出来**的（`{ "V": }` 里那个键本来没有值），而且造完就把两条不同的
话揉成同一个 `""`：`V:`（没值）与 `"V": ""`（一个空串）出来都是 `""`、都不带 flag。事后处理只能瞎猜，
区分不了——只有造它的那一层还知道当时是哪一种。

**已提上游**：[isdk/json-repair.js#3](https://github.com/isdk/json-repair.js/issues/3)（2026-12-05）要
`emptyValues?: 'keep' | 'drop' | 'null'`（默认 `'keep'` = 今天的行为）加一条“这是造出来的空值”的 flag。
NObj 这边不动：库落地以后 `LibrarySwitchesAllNamed` 会逼着把新开关点名，`REPAIR_BASE` 写上一行就接上。
