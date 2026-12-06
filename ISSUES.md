<!-- SPDX-License-Identifier: Apache-2.0 -->

# ISSUES —— 只记**未决**的事

修好的、裁决过的、测过的都不留在这里：证据在提交里，`git log --grep='I-14' -p -- ISSUES.md`
会把当时的账连同代码一起翻出来。这里只有未决条目——没裁决的语义、暂不改代码的观察、
以及约束以后工作的实测结论。

代码注释与测试里出现的 `I-xx` 可能指一条已经不在这里的账：那只是编号，含义按上面的命令找回。
判据（证据仓 `@isdk/nobj-paper` 的 `criteria/`）**不引**这里的编号——`validateCorpus()` 拒绝，
判据只引 `examples/`、`criteria/OPEN-QUESTIONS.md` 的裁决与用例 id。

编号不复用：新条目取历史里出现过的最大编号 +1（`git log -S 'I-<n>' -- ISSUES.md` 查得回旧号用没用过）。

