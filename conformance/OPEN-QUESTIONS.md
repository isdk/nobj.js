<!-- SPDX-License-Identifier: Apache-2.0 -->

# 三个待裁决的规范问题

来源：`REPORT.md` 里的三条实现间分歧。两个实现（`nobj-ref` = JS 参考实现，`nobj-py` = 独立编写的 Python 实现）在 `core-0.1` 上全部通过**已裁决**的用例，剩下的正是规范没写清楚的地方。

**裁决之后：改 `examples/nobj/` 与规范文档，再改实现。不得改语料迁就实现。**

| # | 输入 | Schema | `nobj-ref`（JS） | `nobj-py` | 争的是 |
|---|---|---|---|---|---|
| **D1** | `Tags: coding, typescript` | `Tags: {type: array, items: string}` | `["coding","typescript"]` | `"coding, typescript"`（连数组都不是） | 数组元素边界谁定：猜分隔符，还是语法显式 |
| **D2** | `A: one` + `Zzz: noise` | `properties: {A}` | `{A:"one", Zzz:"noise"}`（隐式 `additionalProperties: true`） | `{A:"one"}` | 未声明键能否进入结果：数据保真 vs 契约边界 |
| **D3** | `A:`（空值） | `A: {type: string}` | `{}`（键被省略） | `{A: null}` | 缺省如何表达：省略 / `null` / `""`。规范文档另一处写的是 `""` → **文档与实现也不一致** |

## 建议与理由（待人确认）

- **D1 → core 不切分，`full` 才切分。** 行内逗号切分假设"逗号不是内容的一部分"，`Address: 五道口, 北京` 必错。core 要的是同输入同结构的可预期性；不切之后结果类型与 Schema 不符，**交给契约层拦截**（ISDK 的机制层负责，解析器不该猜）。
- **D2 → 未声明键不进入结果，但记入诊断**（如 `diagnostics.dropped_keys`）。让模型注入的字段直接进对象＝被调用方扩写契约；静默丢弃又损失可审计性。显式 `additionalProperties` / `patternProperties` 属 `full`。
- **D3 → 省略键。** `""`＝有值且为空，`null`＝显式空，缺键＝没给：三者语义不同，解析器只能表达第三者的本来含义；缺省由 `required` / `default` 决定才可组合。**需回改规范文档中"空字符串"的说法。**

## 已裁决的档位归属（2026-11）

- `skipDirectives`（默认 `$source`）属 **full**。`$source` 是契约字段，**core 不含任何 ISDK 契约语义**——这是第三方能够独立实现 core 的前提（Python 实现过了 core 全部用例，正因为 core 里没有契约语义）。
