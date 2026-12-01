<!-- SPDX-License-Identifier: Apache-2.0 -->

# bench/model-read — 读侧「理解力」基准（judge-free）

## 0. 这份基准测什么

**同一批事实**渲染成多种文本风格；模型读完后回答封闭式问题；**程序化判分，全程无 LLM judge**。
自变量是「同内容 × 不同序列化风格 × 嵌套深度 × 键名风格 × 语言 × 模型档位」，
响应变量是答对率、**不作答率**、以及答对率随深度的**斜率**。

刻意**不测**：输出是否结构漂移、exact-match 保真（那是 DeepJSONEval 一类）。这里模型只**读**不**写**。

刻意**测**：

1. **深度衰减斜率**（每种风格一条，pp/层）；
2. **风格内的危险构造**（`yaml_hazard`：anchors/aliases、`<<` merge key、block scalar `|`、`!!str`、裸 `no`/`0644`）；
3. **协议遵从**（模型是否真的作答，还是把问题抄一遍）—— 见 §1 `noans%`；
4. **表示开销**（每风格的 token 数，`token-cost.mts`）与**规模阶梯**（1B / 2B / 4B）。

结果与勘误全部在 **`RESULTS.md`**（三轮迭代 + 第四轮口径修正）。

---

## 1. 协议条款（写死，避免自己骗自己）

| 条款 | 内容 |
| --- | --- |
| **canary tier** | 主测体是本地量化小模型；前沿模型只作 control。理由：Format Tax 类论文自陈近期闭源模型几乎无 tax；relay 论文（arXiv 2607.09678）自陈强 relay 全格式 ≥0.973、弱 relay 离散度 ×8.7。实测确认：1B 极差 23.3 pp，2B 4.4 pp，4B 0.0 pp。 |
| **同事实控制** | 每种深度下事实条数恒定（`--facts`），变的只有嵌套层数与渲染语法。 |
| **答案格式恒定** | 所有处理组都用 `Q<n>: <value>` 行格式作答；它是常量，故不影响组间比较。它本身是一笔格式税，`free` 对照臂仍未做。 |
| **两个采样 block** | 写死在 `../lib/sampling.mts`，两个采集器共用。`protocol`：`temperature=0, top_p=1, seed=42`（主表）；`replicate`：`temperature=0.7, top_p=0.8, seed=1337+rep`（噪声地板 / 鲁棒性）。**两个 block 排序会不一样**，都要报。 |
| **判分（双口径）** | `acc%` = 全部问题上的准确率（保守，主口径）；`noans%` = 没有可用答案（缺行 **或** 复述问题）；`acc\|ans` = 只在真作答的问题上算。归一化精确匹配 + 数值/布尔/中文数词感知 + 短答案包含。**无 LLM judge。** |
| **配对检验** | 同 `(arm,item,depth,rep,idx)` 上做 McNemar；Wilson 95% CI；单位观测是**单道题**，不是 payload。 |
| **后端** | 同一模型 greedy 读数**不是后端不变的**（实测 yaml 75.0→63.3、nobj_snake 72.8→47.8，CPU vs Vulkan）。主表需 CPU + Vulkan 双跑，外加 `replicate`。Vulkan 更快（1B tg256：120 vs 88 tok/s）且今天 ~600 次调用无复位；ROCm 同日 3 次 `MES unrecoverable`。 |
| **token 记账** | 每个风格的 token 数用**服务端自己的 tokenizer** 测（`token-cost.mts`），用来把「表示开销」与「结构本身」分开。实测 `r(token 增长率, 深度斜率) = −0.79`。 |
| **采数前验出处** | `collect.mts` 在真正调用模型之前检查 `src/`、`bench/model-read/`、判据包是否都已提交；有未提交改动就拒绝采数（`--allow-dirty=dev` 只供挖掘，且会声明不可引用）。每行记 `prov`（GGUF 模型身份）与 `code`（实现 commit、`src/` 指纹、序列化代码指纹、判据指纹）。`--smoke` 不受约束。`out/` 里已提交的旧数据集没有 `code` 字段：引用时出处只能是字节 sha + 本协议。 |
| **泄漏对照** | `--leak` 臂：不给消息只给问题。CS 语料在 1B 和 2B 上都是 **0.0%** → 证明测的是阅读，不是参数化记忆。 |

---

## 2. 文件索引

### 2.1 语料与渲染（处理组的定义）

| 文件 | 作用 |
| --- | --- |
| **`corpus-synthetic.mts`** | 合成语料：确定性生成**同一批事实**，按指定深度装进 1..D 层嵌套。`buildItems(n, depth, _, facts)` 必须用返回数组的第 `i` 个（不是 `[0]`，见伪重复 bug）。含 `questions()` 的订单字段问句。 |
| **`corpus-near-miss-records.mts`** | 多记录 payload：目标记录 + **近似诱饵记录**（near-miss decoys），使答题需要**属性绑定**（锁对记录）而不是读叶子。`buildRecordSets()`。 |
| **`corpus-commonsense-records.mts`** | 常识语料的**记录构造层**：国家档案，值**故意违反先验**（法国的首都=柏林），每题 gold 是短跨度。含 `CS_PRIOR`（先验值，用于避免「分配值恰好等于真实值」的泄漏）、`CS_VERBOSE`（自解释长键名表）、`QStyle = 'natural' \| 'fieldref'`、`ask()`（两种提问措辞）。`buildCS(items, depth, decoys, lang, qstyle)`；`useCommonsenseKeyMaps()` 把键名表注入 `serialization-arms.mts`（入口必须调用）。 |
| **`corpus-commonsense-facts.mts`** | 常识语料的**内容层**：槽位定义、值池、问句模板（en/zh）。两条设计规则来自 1B pilot 的 `note` 事后分析：问短跨度、长备注只留在消息里。 |
| **`record-set-arms-commonsense.mts`** | 把 `CSRecordSet` 渲染成 8 个风格臂。列表标记本身是处理的一部分：YAML 用 `- ` 序列，NObj 用带标签的块。 |
| **`serialization-arms.mts`** | 渲染核心。`FormatName = json \| xml \| yaml \| yaml_hazard \| nobj \| nobj_snake \| nobj_verbose \| prose`；`keyOf()` 决定键名风格（显示名 / snake_case / 自解释长键）；`setVerboseKeys()` 是全局钩子，让**所有**渲染器（含 CS）共用同一键名替换。`nobj_snake` 的诊断意义：在测过的形状上它与纯 YAML **字节相同** → 用来把「键名风格」与「结构」分离。 |

### 2.2 跑测

| 文件 | 作用 |
| --- | --- |
| **`collect.mts`** | 唯一产生模型调用的入口（昂贵）。写 JSONL，每行一次调用：`arm / corpus / qstyle / block / rep / sampling / prov / item / depth / format / facts / questions[] / expected[] / got[] / correct / missing / raw`。`raw` 存**模型原文**，因此判分修复可离线重放。臂自动标记：`leak` > `cs` > `bind`（有诱饵）> `single`（深度地板）。选项一律走 `../lib/cli.mts`（同时认 `--x y` 和 `--x=y`，不认识的选项直接报错）。 |
| **`model-ladder.sh`** | 规模阶梯运维：起**一个** router server（`--models-dir` + `/models/load | unload`），逐模型加载跑网格。端口 8081；**绝不碰 8080（agent 自己的模型）**；`-np 1` 是必须的（iGPU 共享内存下默认 slot 并行在 4B 崩过）。`/models/load` 收的是**文件主名**（`MiniCPM5-1B-Q4_K_M`），带 `.gguf` 会 404。 |

### 2.3 判分与统计（离线，免费）

| 文件 | 作用 |
| --- | --- |
| **`../lib/answer-score.mts`** | 判分器（两侧共用）。归一化精确匹配 + 数值感知（剥货币/单位）+ 布尔感知 + `zhToDigits()`（`十一`↔`11`）+ `wordToNumber()`（`eleven`）+ 短答案包含。`extractAnswers()` 取**最后一条短候选**（避免模型把问卷复述在前段时抓错），`looksLikeQuestion()` 把「复述问题」判为**未作答**而不是答错（zh 臂实测被标记的行 100% 以问号结尾，关键词误伤 0 例）。 |
| **`analyze.mts`** | 主统计器：`analyze.mts <jsonl...> --blocks=protocol,replicate --arm=cs --rescore=1 [--maxitem=2]`。`--maxitem` 把行限制到 payload 子集，用来让 `--items` 不同的两次跑可比（第五轮就是靠它发现键名效应对抽样敏感）。输出 `acc% [95%CI]`、`noans%`、`acc\|ans`、对最优臂的**配对 McNemar**、每风格**深度斜率**、极差。`--rescore=1` 用 `raw` 重算判分 → **判分 bug 修复不需要重跑模型**（这是本轮最省钱的机制）。 |
| **`../lib/stats.mts`** | 统计工具：OLS `slope()`、Wilson `wilson()` / `wilsonStr()`、McNemar `mcNemar()`（`analyze.mts` / `pairwise-compare.mts` 共用，别复制粘贴两份）。 |
| **`pairwise-compare.mts`** | **跨 run** 的配对比较（不同条件、同设计）：按 `(format,item,depth,rep,idx)` 对齐，`pairwise-compare.mts A.jsonl B.jsonl --format=nobj`。措辞 × 键名这种跨条件设计必须用它；每次跑都用 `grade()` 重判，所以判分修复后仍可比。 |
| **`ppl-key-conventions.mts`** | 「键名有多符合语料惯例」的探针 v2：单行真事实（`capital: Paris`）喂 `llama-perplexity`。**已证伪**：`attr_NN` 因可枚举而 PPL 最低，PPL 测的是可预测性不是词频（`RESULTS.md` 7.3）。保留以免重踩。 |
| **`reader-upper-bound.mts`** | **读取器可挽回上限**：用同一个判分器扫描回复的每一行做贪心匹配，测「值在回复里但挂错题」有多少。读侧实测只有 0–3 pp → 证明 reader 的价值在写侧（见 `RESULTS.md` 第六轮附表）。 |
| **`failure-cases.mts`** | 失败考古：按**单条事实**做准确率矩阵、两风格间的**不一致对**（A 对 B 错的实际答案文本）、共同失败模式。正是它发现聚合排名曾被一个长自由文本字段（`note`）主导。支持 `--exclude=note`、`--rescore=1`、`--corpus=cs`、`--a/--b`。 |

### 2.4 诊断与辅助（不调模型，除注明外）

| 文件 | 作用 |
| --- | --- |
| **`yaml-validity-gate.mts`** | 论文级 sanity gate：`yaml` / `yaml_hazard` 臂必须是**合法 YAML-1.2**（`js-yaml` 解析），不能是稻草人。 |
| **`gguf-provenance.mts`** | provenance 记录 CLI：`npx tsx bench/model-read/gguf-provenance.mts file.gguf` → quant、文件、hash、tensor 数；若存在 `general.sampling.*` 则记录作者建议采样参数（测过的模型都是 `null`，所以采样由协议写死）。解析实现在 `../lib/gguf-metadata.mts`，两个采集器把它写进每一行。 |
| **`token-cost.mts`** | 每风格 token 开销，用服务端 tokenizer：`POST /tokenize`（注意**在根路径**，`/v1/tokenize` 会 404；router 未载模型时 body 必须带 `model`）。按深度报 d1/d4/d7 与 chars/token。 |
| **`ppl-message-dump.mts`** | 把每个 (lang,format) 的消息文本导成 `/tmp/ppl-*.txt`，交给外部工具算困惑度。**探针目前失败**（见 `RESULTS.md` §6：多文档结构重复使 PPL 被重复性主导，16 臂全落 CI 内），文件保留以免重踩。 |
| **`dump-arms.mts` / `dump-record-sets.mts`** | 纯渲染转储：花模型调用之前先用眼睛检查处理组是否只差语法。`dump-arms.mts 1,3,6`（单记录 payload）、`dump-arms.mts --cs`（CS 档案）、`dump-record-sets.mts`（多记录 near-miss）。 |

### 2.5 共享库 `bench/lib/`（两侧都用，别在套件里重写）

| 文件 | 作用 |
| --- | --- |
| **`lib/cli.mts`** | 选项解析：`--x y` 与 `--x=y` 都认，`--x --y` 不当值；未知选项报错（曾有过拼错选项被静默当默认值）。 |
| **`lib/sampling.mts`** | 采样协议常量：`SAMPLING.protocol` / `samplingFor('replicate', rep)` / `NO_THINK`。协议决定只写一处。 |
| **`lib/llm.mts`** | OpenAI 兼容 chat 客户端。失败**返回**不抛（`error` / `finish` / `reasoningChars` 都要入库）：`finish_reason=length` 的空回复是数据条件，不是传输 bug。 |
| **`lib/jsonl.mts`** | JSONL 读写：坏行报 `file:line` 并中止。截断的实验文件绝不能被当成「少几行」。 |
| **`lib/table.mts`** | `printTable()` / `mdTable()`：终端、日志、论文表格同一个渲染器。 |
| **`lib/answer-score.mts`**、**`lib/stats.mts`**、**`lib/gguf-metadata.mts`** | 判分、统计、provenance（见上表）。 |

### 2.6 产物

`out/*.jsonl`（每次 run 一行一调用，含 `raw`）、`out/srv-*.log`（server 日志）、`out/router.log`。
**JSONL 是原始证据，必须留**；表都是 `analyze.mts` 重算出来的。

### 2.7 数据纪律（防护写进代码，不靠自觉）

- `--smoke` **不调模型也不写文件**：曾经通过默认 `--out` 把一次真实 run 覆盖成 0 行。
- 重跑前打印被覆盖文件的行数与设计（`lib/jsonl.mts` 的 `describeExisting()`）。
- 过滤条件写错不再输出空表：`analyze.mts` / `failure-cases.mts` 会列出文件里实际的 arm / block（后者直接 exit 1）。
- JSONL 坏行直接中止并报 `file:line`；默认 `--out` 只在 pilot 时用，正式 run 必须带名字。

---

## 3. 复现命令（RESULTS.md 每张表对应一条）

```bash
# 起 Vulkan router（8081/8082 随意；8080 是 agent 自己的，勿动）
~/dev/llama.cpp/build-vk/bin/llama-server --models-dir ~/.local/share/ai/brain \
  --host 127.0.0.1 --port 8082 -c 8192 -ngl 99 -np 1 &

# 冒烟（只看 prompt，不调模型也能看处理组差异）
npx tsx bench/model-read/collect.mts --base-url=http://127.0.0.1:8082/v1 --model=MiniCPM5-1B-Q4_K_M \
  --corpus cs --qstyle fieldref --formats nobj --depths 1 --items 1 --smoke

# 措辞 × 键名 3x3（--qstyle: natural | instr | fieldref）+ 跨 run 配对 + 可挽回上限
for q in natural instr fieldref; do npx tsx bench/model-read/collect.mts ... --qstyle $q \
  --formats nobj,nobj_snake,nobj_verbose --out bench/model-read/out/key8-en-vk-$q.jsonl; done
npx tsx bench/model-read/analyze.mts bench/model-read/out/key8-en-vk-natural.jsonl --blocks=protocol --arm=cs --rescore=1 --ref=nobj
npx tsx bench/model-read/pairwise-compare.mts bench/model-read/out/key8-en-vk-natural.jsonl bench/model-read/out/key8-en-vk-instr.jsonl --format=nobj
npx tsx bench/model-read/reader-upper-bound.mts bench/model-read/out/key8-en-vk-instr.jsonl

# 格式主网格（EN，两个 block：greedy + 采样噪声）
npx tsx bench/model-read/collect.mts --base-url=http://127.0.0.1:8082/v1 --model=MiniCPM5-1B-Q4_K_M \
  --corpus cs --lang en --formats json,xml,yaml,yaml_hazard,nobj,nobj_snake,prose \
  --depths 1,4,7 --items 4 --records 3 --blocks protocol,replicate --repeat 3 \
  --out bench/model-read/out/fixed-en-cpu.jsonl

# 统计（判分修复后一律 --rescore=1）
npx tsx bench/model-read/analyze.mts bench/model-read/out/fixed-en-cpu.jsonl --blocks=protocol --arm=cs --rescore=1

# 泄漏对照（必须 ≈0，否则测的是记忆）
npx tsx bench/model-read/collect.mts ... --corpus cs --leak --formats nobj,prose,yaml --out out/leak-2b.jsonl

# token 开销
npx tsx bench/model-read/token-cost.mts --base-url=http://127.0.0.1:8082/v1 --model=MiniCPM5-1B-Q4_K_M \
  --items=4 --depths=1,4,7 --formats=json,xml,yaml,yaml_hazard,nobj,nobj_snake,prose --langs=en,zh

# 失败考古
npx tsx bench/model-read/failure-cases.mts bench/model-read/out/fixed-en-cpu.jsonl --arm=cs --corpus=cs --rescore=1 --exclude=note

# 合法性 gate
npx tsx bench/model-read/yaml-validity-gate.mts
```

---

## 4. 已知自身 bug 与勘误（都已在 RESULTS.md 记账）

1. **伪重复**：`build*(i+1)[0]` 让 `--items 4` 实际测同一 payload 4 次 → 早期跨 payload CI 作废（同 payload 内的配对比较仍有效）。已修 `[i]`。
2. **先验泄漏**：分配值恰好等于真实常识值（`river=Seine`）。已按 `CS_PRIOR` 排除。
3. **判分器伪影**：中文/英文数词、单位包含（`十一`/`eleven`/`11 nights`）。已修。
4. **复述当答案**：旧 `extractAnswers` first-match-wins，把模型抄下来的问卷当答案判错 → zh 的 51.9 pp「格式差距」大部分是伪影。已修，改为 `noans% / acc|ans` 双口径。
5. **`run.ts`（现 `collect.mts`）从未调用 `setVerboseKeys()`**：`nobj_verbose` 静默退化成 `capital_value` 后缀臂，`CS_VERBOSE` 里 `colors:` 拼错导致 `flag_colors` 退化成 `flag_colors_value`。→ 第六轮"自解释长键"那一列全部作废，第七轮重做，结论反转（显式键更稳，极差 86.1 pp）。教训：**渲染层的钩子必须在入口显式注入，且每个臂要打一条 dump 自检**（`ppl-message-dump.mts` / `dump-arms.mts`）。现在这件事由 `corpus-commonsense-records.mts` 的 `useCommonsenseKeyMaps()` 一个调用完成。
6. **`--qstyle` 从未生效 + `arg()` 静默忽略 `--x=y`**：`Cfg.qstyle` 未赋值 → 标为 fieldref 的那次跑其实是 natural 的**重复**。已修（两种参数形式都认；条件写进输出行 `qstyle`/`questions[]`）。真臂见 `out/key-en-vk-fieldref2.jsonl`，结果见 `RESULTS.md` 第五轮：**键名效应缩到 2–3 pp 且不显著，措辞效应 ≈7 pp 整体偏移**。「读数后端不变性差」的旧证据随伪重复数据一起撤回。

## 5. 未做的对照臂

- `--answer-format free`：不要求 `Q<n>:`，测「强制输出格式」这笔税本身。
- **写侧 / reader 收益**：已建，见 `bench/model-write/`（模型自由输出 → 严格解析 vs NObj reader 的净字段准确率）。读侧仍缺的是把 zh 臂里那些「重述句子其实含答案」的回复喂给写侧 reader 的跨套件对照。
- **惯例距离探针 v2**：单文档 PPL 只对键名/分隔符 token 计分，或「风格续写」探针；另加 markdown 项目符号、中文「标签：值」、CJK 键 JSON、NObj 半角 `:` vs 全角 `：`，以 `noans%` 为主指标。
- **padded-flat 长度对照**：把 d1 填到与 d7 同 token 数，把「长」与「深」彻底分开（现在只有描述性相关 r=−0.79）。
- **hazard 子臂拆解**：tag-only / bare-bool-only / block-scalar-only / alias+merge-only（当前 `yaml_hazard` 反而 ≥ 纯 yaml，需要解释）。
