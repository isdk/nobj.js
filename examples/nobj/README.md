<!-- SPDX-License-Identifier: Apache-2.0 -->

# Normative example files (`examples/nobj/`)

每个 `.md` 文件是**一条规范级示例**：输入文本 + Schema + 期望结果。它们既给人读（文档），也是 `conformance/` 语料的来源。

`nobj-parse.next.cn.md` 里的示例代码块与本目录**同内容、不同载体**：文档给人看，本目录给机器读。两者不一致时以本目录为准，并应回改文档。

## 文件结构

````markdown
<!-- nobj-example
  profile: core-0.1 | full            # 该示例属于哪个一致性档位
  kind: object | result               # 有期望结果 = object；只有文字说明 = result
  source: nobj-parse.next.cn.md §1    # 来源出处（可多个，或写 "conformance"）
-->

# 标题

```text
`
**Name**: Alice
**Age**: 30
`
```

## Schema

```json
{ "type": "object", "properties": { "Name": { "type": "string" } } }
```

## Expected

```json
{ "Name": "Alice", "Age": 30 }
```

## Options

```json
{ "profile": "full" }
```

## Diagnostics              （可选，json：与 options.onDiagnostic 收到的对象比对）

```json
[{ "code": "dropped_key", "key": "Zzz", "line": 2 }]
```
````

**写侧示例**（`kind: render`，自动判定：有 `## Value` 就是写侧）不写 Text 段，改成：

````markdown
## Value

```json
{ "Name": "Alice" }
```

## Expected

```text
`
Name: Alice
`
```
````

写侧用例只对参考实现计分（提取器给它们打上 `skip_implementations: ["nobj-py"]`，Python 侧目前没有写侧）。`## Expected` 用 `text` 语言 + 反引号包裹，比对时忽略结尾空白，**缩进按原样比对**。

## 规则

1. **Text 段用反引号包住**（模拟 JS 模板字面量），使首尾空行与缩进可见。提取器剥掉包裹的反引号及其紧相邻的一个换行。
2. 缺 `## Schema` 的文件会被提取器**跳过并告警**（`npx tsx conformance/extract-examples.ts`）。
3. **JSON 装不下正则**：`x-sep` 的正则以文本形式写 `"/[;|]/"`（`/模式/flags`）。各实现的 runner 自行还原为 RegExp。
4. **没有期望结果的示例**把 `## Expected` 的代码块语言写成 `result`，内容用文字描述行为；此类用例不判 pass/fail，只记录实际输出（`"descriptive": true`）。
5. **`## Expected` 的语言决定期望的类型**：`json` = 结构化比对；`text` = 文本比对（写侧用例）；`result` = 不判定。
5. 语料由提取器生成到 `conformance/cases/20-doc-examples.json`。**不要手改生成文件**；改本目录的示例文件后重跑：

```bash
npx tsx conformance/extract-examples.ts        # 生成
npx tsx conformance/extract-examples.ts --check # CI 里检查是否过期
```
