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

---

## 2026-11-29：缩进复制探针——模型不是保版式的复印机，天花板在 reader（`out/indentcopy-1b.jsonl`、`out/indentcopy-2b.jsonl`，表 `indent-fidelity` 第二块）

脚本：`bench/model-write/indent-copy.mts`；臂不变量：`bench/model-write/indent-copy.test.mts`。
任务只有一个：**逐字复制**一个 9 行块（`Site:` / `Notice:` + 两个同级 + `Detail:` 空值 + 嵌套 `Note:` /
`Items:` + 两个 `- ` 项），4 份内容不同、形状相同的文档 × 7 种缩进版式，greedy，每格 4 次。
7 种版式：`flat`（全无缩进，控制）、`ind2`（2 空格，规范）、`ind3`、`rup`（子比兄弟深一格）、
`rdown`（子比父浅）、`tab`（每级一个 tab）、`mix`（同级交替 2 空格 / tab）。

三列分开算，免得把三件事混成一件事：

- **ceiling（无模型）**：把记录下来的块直接喂给参考 reader，看它自己认回多少叶子；
- **reply**：把模型回复喂给同一个 reader；
- **gap**：reply − ceiling，带符号。**模型是否破坏文档**只看 gap。

结果要点：

- 两个档位都**从不凭空造出参差缩进**（所有版式 0/4）。
- 一致但不规范的版式，reader 完全受得住：`ind3` / `rup` / `rdown` / `tab` 的 ceiling 都是 100.0。
- 真正丢数据的是**版式被破坏**而不是不一致：`flat` ceiling 50.0，`mix` ceiling **33.3**。
- **档位反应相反**：`mix` 上 2B **4/4 逐字复制**，于是 33.3 的天花板原封不动传下去；
  1B 只有 1/4 逐字（它把混用整理成一种），反而认回 58.3（gap **+25.0**）。
  更大的模型更忠实，而"忠实于谁都解析不了的文档"是更坏的结果。
- 1B 相对自己的 ceiling 全都亏：−4.2（规范）到 −12.5（tab）；2B 在规范与 3 空格上亏 −16.7 / −8.3，
  在参差格上正好落在天花板上。

**两起必须记的事**（都不是模型结果）：

1. **第一版探针文档是错的**：它把嵌套键挂在"标量兄弟"下面，而 spec 里"更深的一行"是**多行字符串续行**。
   于是**规范版式**也有 2 个叶子被 reader 判丢，表里的数字描述的探针文档而不是模型。
   现在改成 `Detail:` 空值 + 更深 `Note:`，并用测试钉住：**规范版式必须 6/6 往返**（`indent-copy.test.mts`）。
   旧版的行不再进入任何表。
2. **一份文件被贴错模型标签**：`out/indentcopy-2b.jsonl` 第一次采集时，端口上还留着 1B 的服务进程，
   实际回答的是 MiniCPM5-1B，但文件名与 `MODEL=` 写的是 2B。是 `prov.server.model_alias` 暴露的。
   于是脚本现在**先核对服务进程自报的模型**（`GET /props`），与 `GGUF=` 不符就拒绝写任何一行，
   并且提供 `RESCORE=`：确定性的列（逐字、空白、reader 召回）可以从记录字节重算，不必重跑模型。

教训：**复制保真度不是目标**；"逐字复制率"高而数据丢光完全可能（`mix` 就是），所以表里同时给
ceiling、reply 与带符号的 gap。
