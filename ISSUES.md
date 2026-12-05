<!-- SPDX-License-Identifier: Apache-2.0 -->

# ISSUES —— 只记**未决**的事

修好的、裁决过的、测过的都不留在这里：证据在提交里，`git log --grep='I-14' -p -- ISSUES.md`
会把当时的账连同代码一起翻出来。这里只有未决条目——没裁决的语义、暂不改代码的观察、
以及约束以后工作的实测结论。

代码注释与测试里出现的 `I-xx` 可能指一条已经不在这里的账：那只是编号，含义按上面的命令找回。
判据（证据仓 `@isdk/nobj-paper` 的 `criteria/`）**不引**这里的编号——`validateCorpus()` 拒绝，
判据只引 `examples/`、`criteria/OPEN-QUESTIONS.md` 的裁决与用例 id。

编号不复用：新条目取历史里出现过的最大编号 +1（`git log -S 'I-<n>' -- ISSUES.md` 查得回旧号用没用过）。

## I-40（未决）`locate` 的档位语义在判据里没有出处

`locate` 已经是 NObj 自己的开关（`full` 开、`core-0.1` 关、可关、关掉看得见），证据仓的 §4/§5.5 与
ladder 仪器都按开关说话，L6 也把 `locate: true` 写了出来。但判据账本（证据仓
`criteria/OPEN-QUESTIONS.md`）里搜不到 `locate` 这条裁决：它的档位语义**没有可引用的出处**，判据侧
也就钉不住它。补不补一条裁决，未决。

不必重复的背景：开/关在 288 条 ladder 录制回复上改变 0 行。依赖开关的账、编译期保险与 bracket 的
版本 pin 都已落地，见 `git log --grep='I-40' -p -- ISSUES.md`（本仓 `309f957`）与证据仓 `37b86cf`。

## I-41（未决两条）反斜杠还剩：行通道不报未定义转义；括号档与 NObj 在反斜杠上不可比

- 行通道遇到 JSON 不定义的转义（`\d`、`\C`、`\x41`）现在沉默，伪 JSON 通道却有依赖给的
  `invalid-escape` 记录。同一条字节，走哪条通道决定调用方**知不知道**里面有未定义转义
  （D6 只保证不抛错）。要不要给行通道补一条诊断，未裁决。
- ladder 的 L7 括号档按库自己的默认跑（`escapes: 'json5'`），与 NObj 钉的 `json` 差一条规则，所以那一行
  与 NObj 各档在**沾反斜杠的字节上不可比**（现在语料里没有这样的字节，表才看着齐平）。生成的表注已经
  写明"L7 按库的默认测"并 pin 了版本（`REPAIR_BRACKET`），要不要再点名 `escapes` 这一条差异，未定。

裁决 D15 与落点（`escapes: 'json'`、行通道不再全局 unescape、语料 `cases/95-escapes.json`）见
`git log --grep='I-41' -p -- ISSUES.md`。

## I-46（2026-12-05 实测：`emptyValue` 只管一条通道）同一个空值，一边丢键、一边给空串

**怎么复现**：`profile:'full'`，schema `{ type:'object', properties:{ V:{} } }`。

| `emptyValue` | 行通道 `V:` | 伪 JSON 通道 `{ "V": }` |
| --- | --- | --- |
| `'drop'`（默认） | `{}`（键不见） | `{ V: "" }` |
| `'null'` | `{ V: null }` | `{ V: "" }` |
| `'raw'` | `{ V: "" }` | `{ V: "" }` |
| `'by-type'` | `{}` | `{ V: "" }` |

**为什么算缺陷**：`emptyValue` 是 NObj 的开关，不是档位常量，而伪 JSON 通道当它是空气。契约写“空值丢”，
模型把字段写成 `{ "V": }` 时空值就回来了 —— 与 I-25 / I-41 / I-44 / I-45 同族：通道决定语义。

**方向（未定，先记账）**：库没对应开关（`@isdk/json-repair` 只有 `empty-required` 这条 suspicion），所以要么
NObj 在伪 JSON 结果上补同一条 `emptyValue` 规则（两条通道共用一个后处理），要么给库提开关。前者归 NObj；
改完 ladder 的 L7 括号档要跟着重新 derive（那一档把字节整个交给库）。
