<!-- SPDX-License-Identifier: Apache-2.0 -->

# `bench/` — 两个基准套件（judge-free，模型只跑一次）

本目录回答两个**不同**的问题，所以是两个套件，不是一个。目录名直接写测量对象：

| 套件 | 问什么 | 谁是被测物 | 入口 → 分析 |
| --- | --- | --- | --- |
| **`model-read/`** | 模型能不能**读**序列化结构（格式 × 嵌套深度 × 键名 × 问法 × 语言 × 模型档位） | 模型 | `collect.mts` → `analyze.mts` / `failure-cases.mts` / `pairwise-compare.mts` |
| **`model-write/`** | 模型自由写文本时，我们的 reader 能不能把它变回**值**（围栏、伪 JSON、危险标量、值边界、续写约定） | **parser** | `collect.mts` → `report.mts` / `probes/*.mts` |

两套件的结论互为前提：读侧实测「宽容 reader 只能多救回 0–3 pp」（`model-read/reader-upper-bound.mts`），
所以"自然输出 + 宽容读取"这条主张**只能**在写侧检验；写侧发现的每种失败形态（F1–F7）又是读侧语料要包含的构造。

**每个套件的协议条款、文件索引、复现命令、勘误都在自己的 README 里**：

- `model-read/README.md`（§1 协议条款、§2 文件索引、§3 复现、§4 勘误）+ `model-read/RESULTS.md`（逐轮记录，含**作废数字**及作废理由）
- `model-write/README.md`（P0–P5 实验、提示版本账本、失败模式清单、§7 hint 阶梯）

本文只管**跨套件**的东西：共享库、通用流程、数据纪律、往本目录加东西的规则。

---

## 1. 目录结构

```
bench/
├── lib/            两侧共用的 plumbing（见 §3）—— 别在套件里复制一份
├── model-read/     读侧「理解力」基准；RESULTS.md 是逐轮实验记录
│   └── out/        原始证据（JSONL / load 探针），*.log 不入库
└── model-write/    写侧 reader 基准；probes/ 是不占 GPU 的离线探针
    ├── out/        同上
    └── probes/     开关消融、JSON 通道、候选容忍的证据、键形谓词（python）
```

## 2. 一次实验的固定流程

```bash
cd packages/nobj
npx tsup                                  # 写侧必需：readers.mts 有 freshness guard，src 比 dist 新就直接报错
# 起 router（8081/8082 随意；8080 是 agent 自己的模型，勿动）
~/dev/llama.cpp/build-vk/bin/llama-server --models-dir ~/.local/share/ai/brain \
  --host 127.0.0.1 --port 8082 -c 8192 -ngl 99 -np 1 &

npx tsx bench/<suite>/collect.mts ... --smoke     # 只看 prompt 与处理组，不调模型也不写文件
npx tsx bench/<suite>/collect.mts ... --out bench/<suite>/out/<有名字>.jsonl   # 唯一昂贵步骤
npx tsx bench/<suite>/analyze.mts ...  /  report.mts ...                      # 离线、免费，可反复跑
```

- **模型调用只发生在 `collect.mts`**。改判分器、改 reader、改统计口径 → **重跑分析，不重跑模型**
  （读侧 `--rescore=1`、写侧 `RESCORE=<file>` / `report.mts`）。代价是每一行必须存 `raw`（模型原文）。
- `collect.mts` 的默认 `--base-url` 是 `http://127.0.0.1:8080/v1`（读侧）——那是 agent 自己的端点。
  正式跑**必须**显式 `--base-url`（或 `BENCH_BASE_URL`），并把 `--model` 与 `--gguf` 一起给（provenance 进每行）。
- 规模阶梯用 `bench/model-read/model-ladder.sh`：**一个** router + `/models/load|unload`，`-np 1`，绝不碰 8080。

## 3. `bench/lib/` —— 两侧共用

| 文件 | 作用 | 为什么单独存在（都是踩过的坑） |
| --- | --- | --- |
| `cli.mts` | `flag` / `flagOpt` / `numFlag` / `listFlag` / `hasFlag` / `positional` / `knownFlags` | `--x y` 与 `--x=y` 都认；不认识的选项**直接报错**。拼错的选项曾被静默当默认值 → 一个"测出来的结果"其实是默认条件（ISSUES I-17）。 |
| `sampling.mts` | `SAMPLING.protocol`（greedy）/ `samplingFor('replicate', rep)` / `NO_THINK` | 采样是**协议决定**，不是 per-model 小动作。两个 block 排序会不一样，都要报。思考开关（`chat_template_kwargs`）不写 → MiniCPM5-1B 64 行 `content=""` 且无 error。 |
| `llm.mts` | 唯一的 OpenAI 兼容 chat 客户端 | 失败**返回**不抛：一次坏回复不能毁掉几百次调用，`error` / `finish` / `reasoningChars` 都进数据。不依赖厂商 SDK，论文数字要能对着裸 llama.cpp/vLLM 复现。 |
| `jsonl.mts` | `readRows` / `readMany` / `outFiles` / `writeRows` / `describeExisting` | 坏行 → 报 `file:line` 并中止：被截断的实验文件绝不能"少几行"照常评分。重跑前打印被覆盖文件的行数与设计。 |
| `answer-score.mts` | 判分器（两侧共用）：归一化精确匹配 + 数值/布尔/中文与英文数词感知 + 短答案包含；`extractAnswers` / `looksLikeQuestion` / `grade` | 曾经把模型**复述的问卷**当答案判错，zh 侧 51.9 pp 的"格式差距"大部分是判分伪影 → 现在 `noans%`（未作答）与 `acc | ans` 分开报。 |
| `stats.mts` | `wilson` / `wilsonStr` / `slope`（OLS）/ `mcNemar` | 论文里引用的区间和配对检验只能有一个实现；两处算法不同 = 迟早互相矛盾。 |
| `table.mts` | `printTable` / `mdTable` | 终端、日志、论文附录同一个渲染器，两处对齐方式不同就会有人抄错表。 |
| `gguf-metadata.mts` | GGUF 头部解析 + `provenance()`（CLI：`model-read/gguf-provenance.mts`） | 量化档、文件 hash、作者声明的采样参数（`general.sampling.*`，实测本实验室的检查点都是 `null`）必须写进每一行，否则数字不可比。 |

## 4. 跨套件的数据纪律（写进代码，不靠自觉）

1. **judge-free**：金 span + 程序化判分。需要裁判才可信的数字就不是数字。
2. **一行一次调用**，且这一行自带全部实验条件（`arm / corpus / qstyle / block / rep / sampling / prov / format / depth / facts / raw / finish …`）。
   任何引用数字都要能回溯到文件。写侧提示实验还把**提示版本号**写进每行（换措辞就是换实验，`PROMPT=` 必须带上）。
3. **对照臂必须能证伪自己**：读侧 `--leak`（只给问题不给消息，必须 ≈0，否则测的是参数化记忆）、
   `yaml-validity-gate.mts`（`yaml` 臂必须是合法 YAML-1.2，不能是稻草人）、写侧 `reader-selftest.mts`（12 种合成输出形态，不占 GPU）。
4. **依赖身份要出现在输出里**：写侧消融表头部打印 `dependency: @isdk/json-repair <版本> + entry mtime`——
   那张表曾被一次依赖修复完全翻掉（I-22）。
5. **作废的数字留在原处并注明作废理由**，不删。勘误账本：`model-read/README.md` §4、`model-read/RESULTS.md`、`model-write/README.md` 各版本表。
6. 失败探针（`ppl-*.mts` 等）**保留**并在 README 标注"已证伪"，以免后人重踩。

## 5. 仓库规则（本目录特有）

- **全部 `.mts`**：根 `package.json` 没有 `"type": "module"`，tsx 会把 `.ts` 当 CJS，而写侧 reader 要 import 带
  top-level await 的 `@isdk/json-repair`。用 `.mts` 就不用在 `bench/*/` 埋 `{"type":"module"}` 占位文件。
  `tsconfig.json` 的 `include` 相应写 `bench/**/*.mts` → `pnpm run typecheck` 覆盖 bench。
- **lint 覆盖 bench**（`eslint.config.mjs` 给 `bench/**/*.mts` 开 `no-console` 豁免：stdout 就是它们的产出）。
- `out/*.jsonl` 与 `out/load-*.json` 是**已提交的原始证据**（论文数字回溯到它）；`bench/**/out/*.log` 在 `.gitignore`
  （server 日志可再生，provenance 已在 JSONL 行里）。
- `bench/**/out/` 在 `.prettierignore` 里：判据与证据只读，不改写排版。
- **一次性调试脚本不留仓库**（曾删 `dbg*.ts` / `thinkprobe.ts` / `i22-repro.ts` / `multiline-hint-test.ts`）：
  结论与条件写进套件 README 与 `conformance/ISSUES.md`；要复查行为就跑 `reader-selftest.mts` 和
  `test/nobj-model-output.test.ts`（后者把写侧数字依赖的输出形态钉成单元测试）。

## 6. 往本目录加东西

1. 先写**条件与判分**，再跑模型：`--smoke`（不写文件）→ `dump-arms.mts` 逐臂肉眼检查处理组是否只差语法。
   渲染层的钩子必须在入口显式注入（`useCommonsenseKeyMaps()` / `setVerboseKeys()`），否则臂会**静默退化**成另一个条件。
2. 共用逻辑进 `lib/`，别在套件里复制（判分、统计、选项、JSONL、HTTP、表格、provenance 都已收口）。
3. 新条件一律走 `knownFlags()` 白名单 + 写进输出行；新对照臂要说明它能推翻什么。
4. 产生规范含义的发现 → 进 `conformance/ISSUES.md` 裁决，**再**改 `src/`；改完直接重跑分析步骤就能看到 reader 行的变化。
   parser 的行为改动来自实验后的分析总结，不来自"顺手加个容忍"。

## 7. 还没做的对照臂

见 `model-read/README.md` §5（`--answer-format free`、padded-flat 长度对照、hazard 子臂拆解、惯例距离探针 v2）与
`model-write/README.md` §7（hint 阶梯：目标函数是"给定字段找回率下所需的最弱暗示"）。
