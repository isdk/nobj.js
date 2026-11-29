# 写侧采数日志

写侧的结论一律以生成表为准（`paper/tables/ladder*.md`、`paper/tables/constrained.md`，由
`paper/gen-tables.mts` 从这些 JSONL 重算）。本文件只记"哪一轮是怎么采的、当时看到了什么"。

## 2026-11-29：受约束解码基线（`out/cd-line-display-1b.jsonl` 等 10 个文件）

审稿人一定会问"受约束解码不是把这些问题直接消掉了吗"。这一轮把它测掉，而不是口头让步。
语法与 schema 由 `bench/model-write/constraints.mts` 生成（GBNF / JSON Schema / 无 schema 的 JSON mode），
每行记录 `constraint={kind,keying,keys,grammarSha}`。

```bash
npx tsx bench/model-write/collect.mts --base-url=http://127.0.0.1:8099/v1 --model=MiniCPM5-1B-Q4_K_M \
  --tasks 8 --corpus plain,hazard --blocks protocol --arms nobj \
  --constraint line --keying display --gguf ~/.local/share/ai/brain/MiniCPM5-1B-Q4_K_M.gguf \
  --out bench/model-write/out/cd-line-display-1b.jsonl
npx tsx bench/tolerance/collect.mts bench/model-write/out/cd-line-display-1b.jsonl
```

- **语法确实消掉结构失败**：display 键的 line 语法与 JSON Schema 下，阶梯对应档 recall = 100（无语法时 75.0 / 0.0）。
  语法在场时阶梯是多余的，我们不假装相反。
- **没消掉键名效应，也没消掉能力门控**（按槽计分：语法固定字段顺序，槽 i 就是字段 i）：
  1B 按槽值正确率 display 100.0 → abbrev 68.8 → opaque **23.5**；2B 五个条件全 100.0。
  opaque 语法下 1B 有 **8/16 行没跑完**，退化成复读（"…the bridge was rebuilt in 1910 and the bridge…"）撞 token 上限；
  跑完的那些把值放错槽。语法选了名字，选不了名字的含义。
- **六个 hazard 值在每种能绑上的条件下都逐字节相同（48/48）**：模型抄 `0644`/`no`/`null` 是忠实的，
  把它们变成 420/false/空的是后面的 reader——阶梯与受约束解码管的是管道两端，不是竞品。
- **无 schema 的 JSON mode 自身是 hazard**：1B 产出合法但缺字段的 JSON（256 槽里 223 有值，按槽 78.9）。
- 边界（论文 §5.7/§6 同此）：贪心一遍、每条件每模型 16 条回复、单一语法引擎、schema 属性类型是我们选的。
  这一轮用来**定位**语法负责什么，不是 decoder 横评。

---

## 2026-11-29：定界标点与退化输出（`quote-*.jsonl`，表 `quoting`）

外部提出："见过 2B 小模型无限循环，改一个标点输出就正常且正确。"
本仓库里已有能回答这个问题的采数（长值引用探针 `bench/model-write/long-value-quoting.mts`），
只是之前没进论文。这一轮把它定价，并把"无限循环"变成可数通道。

判定规则（`bench/lib/degeneration.mts`，有单测）：按空白切 token，**某个 6-gram 重复 ≥4 次即判退化**；
语料里正常回复最多重复 3 次、退化回复 4–289 次，分界干净。

- **定界方式决定成败（同一句话，只换定界与指令）**：1B 上
  `Notice text:` + 缩进块 **98.5**、JSON 风格 **27.4**、同行不加引号 **19.3**、双引号 **9.4**、单引号 **0.0**；
  2B 同五种全部 **≥96.8**。值里本身含引号时，"用引号包值"是在要求模型把定界符嵌套进被定界的东西里 →
  1B 直接丢字段（28/36、36/36）。
- **退化只出现在 1B**：双引号形式下 6-gram 最多重复 **88** 次，回复不终止 → 一次丢掉全部字段；
  2B 在这些单元 0 次。§5.7 的占位键语法也是同一通道（1B 8/16 复读截断）。
- **对"改一个标点就好了"的诚实解释**：不是模型看懂了新标点，是 token 流离开了吸引子。
  所以**承载契约的标点**（值到哪结束）动几十 pp，**只装饰标签的标点**（`- `、`**`）动 ≤1.9 pp（表 `register`）。
- **prompt 版本是硬变量**：同一 `indent` 形式在 v7 是 98.5、v7r 是 **0.0**（1B）——一次我们没当成处理的
  提示改写把一个格子推满了整条量程。故表里每列都写版本号，§6 的 prompt-version 威胁也用它作最强例证。
