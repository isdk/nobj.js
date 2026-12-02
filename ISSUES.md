<!-- SPDX-License-Identifier: Apache-2.0 -->

# ISSUES —— 只记**未决**的事；已修复的不在这里记账

**规矩**：缺陷修好了就从这里删掉，证据进提交注释——修它的那次提交同时包含记账正文与代码，
`git show <hash>` 就是完整记录。本文件因此只有两种东西：

- **未决项**：未裁决、暂不改代码、实验事实与结论（它们约束以后的工作，不是"已经修好的缺陷"）；
- **索引**：每个已结的 issue 一行——ID、一句话结论、记账所在提交。

索引不是账本的替身，是**引用的落点**：代码注释、bench 文档、套件 README 都引 `I-xx`（**语料不引**：
`validateCorpus()` 拒绝任何判据引用工程账本，判据只引 `examples/`、`OPEN-QUESTIONS.md D<n>`、`README.md §…`）。删账而不留索引，等于制造指向空气的引用。闸门（`test/docs-hygiene.test.ts`）钉三件事：

1. 本文件不得出现"已修复 / 已修 / 已实现 / 已结 / 已补 / ✅"状态的条目；
2. 本仓 `src/`、`test/` 与被闸门口径收录的文档里出现的每个 `I-xx`，都必须能在本文件解析——未决条目或索引行。
   证据仓（`@isdk/nobj-paper`）与其中的判据也引 `I-xx`，但不在本仓闸口的射程里：收条目时**必须**留行，否则那边引到空气没人报警；
3. 索引里的 hash 必须是本仓库真实存在、且当时确实动过这份账本的提交。

编号复用过的两个（I-6、I-15）都已结（各自更早的那半结论在 I-27 计数器口径、I-21 档位收口）。
新条目**不要**复用这两个号。

2026-12-02 一轮清账：已裁决的（I-6、I-7、I-23）、以及属于测量方法学的（I-15、I-16、I-25——它们
的正文本来就是证据仓 `bench/model-write/README.md` P0/P1/P4 的副本）都收进索引；正文进历史，
`git show a326f30` 就是当时的完整记录。同一轮还把判据从工作区包收口成证据仓里的 `criteria/` 目录
（只发 `@isdk/nobj`），所以 I-35 / I-37 两行读起来像旧事：它们是当时那一步的记录，不是现在的布局。

## 索引（已修复 / 已裁决 / 已结案：证据在提交里；本表截至 2026-12-02）

| ID | 结论 | 提交 |
| --- | --- | --- |
| I-1 | `core-0.1` 的布尔词表只有英文，与"CJK 键与值"冲突 → 按档位补齐词表，裁决 D4 | `75a9bc7` |
| I-2 | 无 schema 的推断模式文档/实现/语料三者不一致 → 裁决 D5：`undefined` ≡ `{}`，推断只在 `full` | `75a9bc7` |
| I-3 | 无 schema 模式下往返性质被破坏 → 随 D5 修复；论文措辞限定为 full 档 | `75a9bc7` |
| I-4 | 曾决定把 Python 第二实现"冻结不维护" → 该决定已撤销：它是独立的 `core-0.1` 实现与规格过拟合探针（见 I-28） | `75a9bc7` |
| I-5 | CJK 语料覆盖太薄 → 补 `cases/30-cjk.json`（D6/D7） | `75a9bc7` |
| I-6（编号复用：更早那半是计数器口径，结论在 I-27） | `json-repair` 的 fastpath 已经是 NObj 的可观察行为，所以它属于评分面：钉版本 + 进 provenance（见 I-39）、core 档**不**把伪 JSON 当 JSON（已实现，2026-12-02 实测 core 返回原文）。"零依赖"只为核心解析器的独立构建与 core 的可实现性买单 | `a326f30` |
| I-7 | 裁决：不存在"无 schema"的部署场合，多词键推断不是缺陷。**本条的实测表已被 I-14 的键语法收口推翻**——今天无 schema 也推断多词键（`Country` / `Official language` 都进结果）。两个跟进里，键名归一化已实现（`normalizeKeyName`，已导出）；"显示名键依赖 schema"这句不再成立 | `a326f30` |
| I-9 | `core-0.1` + 空 schema 永不推断对象 → 升格为规范：推断属 `full`，语料反向钉住（D5） | `a326f30` |
| I-10 | 声明 `name` 后 canonical 键反而不被接受 → 键名匹配改为 canonical/display 都认 | `a326f30` |
| I-12 | JSON 形态里"含空格的键"被错切：根因在上游 `@isdk/json-repair`，owner 已修（见 I-22）；最小复现由 `test/nobj-parse.keyname.test.ts` 固定 | `a326f30` |
| I-13 | 档位收口：别名归一化属 `full`；写侧原本忽略 `options.profile` → 已实现 | `a326f30` |
| I-14 | "什么是键"没有规范导致两套实现真分歧 → 已裁决并写成语料 `cases/60-field-label-grammar.json` | `a326f30` |
| I-15（编号复用：更早那半的结论在 I-21） | 提示措辞本身是首要失败通道（等价改写让 2B 从 100% 掉到 0%；指令句被字面写进输出）。条件与结论在证据仓 `@isdk/nobj-paper` 的 `bench/model-write/README.md` P0——账本里那份是副本，删 | `a326f30` |
| I-16 | 值里含引号：解析侧无需新代码（双/单引号都剥、`\"` 能还原、不配对不修）；写侧引号策略不可靠，结论与提示版本账本（v3–v8）在 `@isdk/nobj-paper` 的 `bench/model-write/README.md` P1 | `a326f30` |
| I-17 | runner 静默失败 + 过期结果被当成现值 → 工具修复 | `a326f30` |
| I-18 | 强调标记分层：我曾把测试期望改成迁就实现，已回滚；分层规则进语料 `cases/70-emphasis.json` | `a326f30` |
| I-19 | 结构与命名：新功能单独成文件、类型名要能脱离上下文读懂 → 已重构 | `a326f30` |
| I-20 | 选项默认值在解析递归里被反复推导、默认档位无契约 → 已修 | `a326f30` |
| I-21 | `fences`/`pseudoJson` 在 core-0.1 也默认开，与文档矛盾 → 方案 A：模型输出容错属 `full`，core 字面取文；四个功能开关不是新档位（同一提交实现） | `a326f30` |
| I-22 | 围栏 + JSON 修复路径的测量曾被 `json-repair` 的带空格键名缺陷翻错 → 上游修复后重测；教训是**依赖版本必须进 provenance**（见 I-37 里未做完的部分） | `a326f30` |
| I-23 | 裁决：整行被一对引号包住的那行**不是字段行**（引号里就是字符串）。已落进两套实现与语料：`tol-007` 由探针转为判定用例，两实现一致、语料 0 分歧。当年提的"整行引号 + `lineLooksLikeField` 语法门"按裁决不实现，探针留在 `@isdk/nobj-paper` 的 `bench/model-write/probes/whole-line-quote-rule.mts` 作为依据 | `a326f30` |
| I-24 | NObj 把自己的 options 直接传给 `jsonRepair`，那边开关一个都没生效 → 已修（开关映射） | `a326f30` |
| I-25 | 提示结构因子：两空格续写是唯一两侧都稳的约定；块顺序是 (模型档位 × 写法) 的交互，单独就能差出 94 pp；逐字模板证明 reader 无损（2B 三臂 100.0）；greedy 服务端有 ~3 pp 抖动 → 所有对比走配对检验并报重跑次数。结论在 `@isdk/nobj-paper` 的 `bench/model-write/README.md` P4 | `a326f30` |
| I-27 | 报告把一条用例数两遍、对过期结果照常放行（含"计数器口径重叠"那次复用编号的旧账）→ 报告成为纯函数 + 完整性码（STALE/SUITE/DUP/UNKNOWN/MISSING），过期即拒并 exit 1 | `bc3ca5c` |
| I-28 | 第二实现会静默少判（没 schema 就当不支持）→ 未实现的开关值必须显式 `skipped`；信封声明支持面；跨语言三态判定由测试钉住 | `5816d5d` |
| I-29 | 三条探针结案 + 两处比较语义分歧 → runner 与记录用同一个断言谓词（`caseMatches`）；语料本身开始被 `validateCorpus()` 检查；新增裁决 D9 | `5cc2995` |
| I-30 | 文档里的数字全部过期（写 11 条实际 23 条、README 写 76/71 实际 79/75）→ 文档闸门：手抄一致性数字即失败，`conformance:stats` 才是数字的住处 | `0e8e1dd` |
| I-31 | 提交进仓库的 run log 让坏掉的实现全绿（改坏 `nobj_core.py` 后仍 204 passed）→ run log 不再提交、测试现场执行实现 | `9682d3d` |
| I-33 | 报告把"缺裁决"数成 divergence，还把未判探针算进"双方都判分"的分母 → 未判探针分歧单列 `Open disagreements`，退出码只由判过分歧驱动 | `a56ade2` |
| I-34 | 四处文档把工程产物当论文主张卖；信封 `role: "paper"` 邀请误引 → 论文主张改为 C1/C2/C3，`role` 改 `"core"`，加文档闸门 | `9bd3d51` |
| I-35 | 判据与被判的实现同仓：读判据必须先拿一个实现 → 拆成独立包/仓库 `@isdk/nobj-conformance@0.1.0`（语料指纹 `d35ecabc7163fe63` 搬迁前后不变）。**这行是当时的做法**：判据后来收口为证据仓里的 `criteria/` 目录，不再单独发包，只发 `@isdk/nobj`；语料指纹与套件标签 `nobj-conformance/0.1.0` 都没动 | `c15e75a` |
| I-36 | 合并两个 run 目录后同一实现被判两次（每行列和都对、旧检查全过）→ 新增完整性码 `DUPIMPL`，`loadRuns` 的 `file` 带目录 | `c15e75a` |
| I-37 | 工程侧消费套件包 `dist`：生成器会无声落后于判据源码；只发 ESM 还会让 CJS 侧崩 → 双格式产物 + `needsBuild()` 新鲜度闸门（`conformance/suite-build.mts`）——判据收口成 `criteria/` 目录后这条闸门没有对象了，`suite-build` 随之下线 | `6b95ace` |
| I-39 | workspace 依赖下，provenance 里的**依赖版本号不指认代码**：ladder 的 stamp 印着 `0.1.2`，用的却是依赖仓库 2026-11-09/10 的修复（npm 上那份 1 月的包复现不了这些行）；依赖工作树脏也不被拦 → `implDeps()` 对被 symlink 到外部仓库的依赖输出 `版本+commit`，依赖仓库里**能进代码的**未提交路径（`src`、`dist`、`py`、`package.json`）同样算不可引用，已记录的 run 不事后改 stamp 但报告与表把漂移说出来（`depDrift()`）；12 份 ladder 报告按干净的 `0.2.0+5dd9e86` 重新 derive | `1b30631` |

## I-8（2026-11-08 实测，来自写侧基准）`---` 文档起始行使无 schema 推断放弃

`---\ncapital: Berlin` → 返回字符串。模型模仿 YAML 输出时经常带 `---`。
需要裁决：`---`/`...` 在 NObj 里是噪声（跳过）还是语法（文档分隔）。倾向 `full` 档跳过、core 档保持原样。

2026-12-02 复现仍在：`NObjParseNext('---\ncapital: Berlin', {}, {profile:'full'})` → 返回原文；
去掉首行 → `{capital:"Berlin"}`。语料里没有这条（`validateCorpus()` 也管不到未裁决的语义）。

## I-11（2026-11-08 实测）未声明的 `key:` 行被**吞进上一个值**（值无边界）

当时的复现脚本 `dbg9.ts` 已删除；该边界现由 `test/nobj-tolerance.test.ts` 固定（declared-only vs any-field-line 两种边界规则）：

| 输入 | 输出 |
| --- | --- |
| `Capital: Berlin\nOfficial language: Italian` | `{"capital":"Berlin","language":"Italian"}` |
| `Capital: Berlin\nlanguage: Italian` | `{"capital":"Berlin\\nlanguage: Italian"}` |
| `Capital: Berlin\nregion: Corsica\nOfficial language: Italian` | `{"capital":"Berlin\\nregion: Corsica","language":"Italian"}` |

即：**长得像 `key: value` 但不匹配 schema 的行，不会终止上一个字段**。
JSON/YAML 都会把这种行当边界（YAML 甚至会直接报错）。

写侧基准里 hazard 语料 40 个 wrong 字段**全部是这个机制**，不是类型污染：
`got="yes\nhighest_mountain: Kilimanjaro\nlongest_river: N/A\n..."`（`goldTextInRaw=true`、`gotTextInRaw=false`）。

**D2 的准确状态（`src/nobj-parse.ts:293`）**：`full` 下未声明键确实进结果，但被三个条件同时把守：

```js
if (line.indent === baseIndent && (isDirective || i > maxKnownLineIdx)
    && !displayNames.includes(dynamicKey) && !propKeys.includes(dynamicKey))
```

1. `i > maxKnownLineIdx`：未声明键**只在最后一个已声明键之后**才被保留。**夹在已声明键中间**的未声明键不会被保留——
   而且由于没有任何规则终止上一个值，它被**吞进上一个字段的值**（比丢弃更糟：污染）。这就是 D2 的"位置限制"的实际代价。
2. 第三个条件（旧写法，精确字符串比较）让**声明了 `name` 的 canonical 键**既进不了 Phase 1（只匹配 display）
   也进不了 Phase 2（被 `propKeys.includes` 排除）→ 必然被吞。**已修**：改为 `normalizeKeyName` 比较，
   canonical 与 display 都在 Phase 1 匹配（见 I-10 实现说明）。

需要裁决：

1. **边界规则**：`key: value` 形状的行是否总是新字段（哪怕键未声明、哪怕 profile 会丢弃它）；
2. 还是反过来：只有缩进/续行标记才允许值跨行（现在的行为等于"任何不认识的行都是续行"）。

**2026-12-02 补**：救它的开关已经有了——`options.boundaries: 'any-field-line'` 让任何 `key: value` 形状的行都
终止上一个值（`test/nobj-tolerance.test.ts` 钉住两种边界）。**默认仍是"不认识的行都是续行"**，
所以未决的是**默认值该不该改**，不是"有没有办法"。`bench/tolerance/ladder.mts` 把这档标成
"measured, but NOT production"：它进过 ladder 的档位表，因此它的效应被量过，但没进产线语义。

**负责人裁决（2026-11-08）：nobj 应当按 schema 声明的类型来**——类型保护本身已验证有效
（`type:'string'` 下 `yes→"yes"`、`0644→"0644"`、`null→"null"`、`N/A→"N/A"`、`119→"119"`，
整块 ``` 包裹也保持，见 `test/nobj-model-output.test.ts`）。剩下的 wrong 全是 I-11 的边界问题，不是类型问题。

## I-26（待裁决；2026-12-02 重测过）伪 JSON / 围栏通道**绕过** NObj 的值层；`coerceTypes` 也救不了声明为 string 的数字

实测（`npx tsx bench/model-write/probes/json-channel-coercion.mts bench/model-write/out/writer-1b.jsonl`，40/64 行走 JSON 通道）：

```
mapped today (keyMatching:true, aggressive)   exact 272/640 | 非字符串值 8 | 造出的键 56
+ keyMatching:false                           exact 208/640                        （I-24 映射在此语料 +64 精确字段）
+ additionalProperties:remove                 exact 272/640 | 造出的键 0
+ coerceTypes:false / true                    exact 272/640（与默认完全相同）
```

两个事实：

1. `src/nobj-parse.ts` 的两处 JSON 通道都是 `return await jsonRepair(...)`，**没有走 `adjustResolvedNObjValue`**：`emptyValue`、`skipDirectives`、类型解释这些值层规则在 JSON 通道里不生效，与行解析通道行为不一致。
2. 模型写 `"Population in millions": 12`（schema 声明 `string`）时，json-repair 返回**数字 12**：`coerceValue` 对严格 JSON 标量只在 `types` 含 number/integer 时做转换，不做 number→string。同一值走行解析通道（`Population in millions: 12` + `type: string`）则保持文本 `"12"` —— **同一 schema 同一值，走哪条通道决定类型**，这正是 NObj 反 YAML 式静默转型卖点被自己绕过的地方。

**2026-12-02 重测**（`bench/model-write/probes/json-channel-coercion.mts bench/model-write/out/writer-1b.jsonl`，同一份记录）：

```
mapped today (keyMatching, aggressive)   exact 280/640 | type-damaged 8 | invented keys 56
+ coerceTypes:false                      exact 272/640 | type-damaged 8 | invented keys 56
+ coerceTypes:true                       exact 280/640 | type-damaged 8 | invented keys 56
+ additionalProperties:remove            exact 280/640 | type-damaged 8 | invented keys 0
+ keyMatching:false                      exact 208/640 | type-damaged 0 | invented keys 48
```

三条变化与一条更正：精确字段数从 272 涨到 280（键语法收口的功劳），**`type-damaged` 仍是 8**（值层绕过没修），
`additionalProperties: 'remove'` 仍能把造出的键 56→0 且不损失精确字段——**当年那条映射提案至今没实现**。

更正一处：当年写的 `coerceTypes:false / true 与默认完全相同` 不复现——现在映射里打开 `coerceTypes`
多拿回 8 个精确字段（272→280）。它是否修掉 `type-damaged` 是另一问，先记录这个差异，别照旧表做判断。

提案（等你裁决）：JSON 通道拿到结果后**同样过一遍 `adjustResolvedNObjValue`**（值层统一），并把 `additionalProperties: false → additionalProperties: 'remove'` 加入映射（实测造出的键 56 → 0，精确字段数不变）。`coerceTypes` 是否映射需要先在 json-repair 侧确认语义（当前它对"声明 string 的 JSON 数字"不做转换）。

## I-32（未决）声明键匹配的**大小写**在 core-0.1 上就被折了，两套实现因此相反（截至 2026-11-13，9682d3d 起实测）

**怎么发现的**：不是语料发现的，是 `bench/tolerance` 的宽容度阶梯发现的。同一批模型输出按 8 档 reader
重读，召回评了两路：一路让评分器自己归一化键名（`field-score` 的默认），一路**逐字**匹配声明名。
`hazard|yaml` 那 8 条在 L1（`core-0.1`）逐字只有 **18.8%**、归一化匹配 **50.0%**（红利 **31.3pp**），
到 L2（`keyNames: 'normalized'`）逐字也变成 **50.0%**（红利 **0.0**）。也就是说：默认那一路把
解析器的键名宽容度**完全看不见**了——评分器替解析器做了归一化。顺着这条差异往回查，才看到实现的分歧。

**实测**（同一 schema：`Country` / `Official language`）：

- `nobj-ref`（`src/`，`profile: 'core-0.1'`）：`country: France` → `{"Country":"France"}`；
  `official_language: Italian` → 保留成自己的键 `"official_language"`。
- `nobj-py`（`conformance/py/nobj_core.py`，同一 profile）：`country: France` → `{"country":"France"}`。

原因在 `src/key-matching.ts`：`getObjectKeyRegex()` 无条件带 `i`。同文件的注释说 core-0.1
"matches the literal canonical key, so a minimal implementation stays byte-predictable"——
`keyNames: 'literal'` 实际只挡住**格式**折叠（`official_language` / `officialLanguage` / `OFFICIAL-LANGUAGE`），
**不挡大小写**。spec 文本与实现不一致。

**语料缺口**（脚本核过）：改这条之前的 154 条里，**0 条** core-0.1 用例的输入是声明键的大小写变体
（新增的探针之后是 1 条）。所以两套实现在这里相反，报告仍是 `0 divergence(s)`——证据源有洞，
不是实现有洞。这与 I-14 同类：语料没写的地方，第二实现就是自由发挥。

**本轮已收口**（不改语义）：新增探针 `kn-casefold-probe-021`（`profile: 'core-0.1'`，
`expected: "DIVERGENCE_PROBE"`，`ruling` 指向本条）；`conformance/second-impl.test.ts` 把探针改成
**必须登记**（`OPEN_PROBES` 列出 id 与它等的台账条目，并检查该条目真的在 `ISSUES.md` 里）；
`bench/tolerance/ladder.mts` 的 L1/L2 标签改正——L1 是"声明键"（大小写照折），L2 买的是**格式折叠**，
并加了一个测量测试钉住 `L1 → ['Country','official_language']`、`L2 → ['Country','Official language']`。

**待裁决**（改哪边都会改变第二实现的结果，所以先写裁决再动实现）：

- **路 A**：承认"声明键匹配大小写不敏感"属于 core-0.1 → 改 spec 文本（`keyNames: 'literal'` 的定义
  写明只管格式），`nobj-py` 对齐 JS。代价：core 的"字节可预测"承诺变窄，第三方最小实现必须实现折叠。
- **路 B**：core-0.1 严格逐字（JS 去掉 `i`）→ 代价实测过一部分：`hazard|yaml` 那批里 31.3pp 的字段
  本来靠大小写/格式命中，严格逐字后要靠 L2 才救得回来。生产用 `full`，不受影响；受影响的是 core 档用户。

裁决前，这条在报告里显示为 **open disagreement**（见 I-33），不计入 divergence。

## I-38（未决）同级缩进不等宽 / 制表符混用时，core-0.1 上两套实现给出**三种相反结果**，参考实现**静默丢字段**（截至 2026-11-29，aa383df 起实测）

**怎么发现的**：外部提问"一个字段缩进 2 空格、另一个 3 空格、还有一个 4 空格，算同一层吗？空格和 tab 混用呢？"。
先查 spec：`natural-language-object.cn.md` 只写"嵌套对象通过缩进来定义"，**从未定义缩进单位**，也没写同级必须等宽；
§缩进敏感性 里"深层嵌套时易出现制表符与空格混用问题"是**风险清单**，不是裁决。于是补语料、再测实现、再测模型。

**语料**：`packages/nobj-conformance/cases/90-indentation.json`（1 条判分对照 + 5 条探针，全部 core-0.1，两实现都跑）。

**实测**（`conformance/REPORT.json` 的 `Open disagreements`）：

- 兄弟比前一个深一格（`Outer:` / `A`@2 空格 / `B`@3 空格）：`nobj-ref` = `{"Outer":{"A":1}}`——**B 整个消失，不报错、无 diagnostic**；
  `nobj-py` = `{"Outer":{"A":1,"B":2}}`（当同级）。
- 兄弟比父更浅（`A`@4 / `B`@2）：`nobj-ref` 同样丢 B；`nobj-py` 当同级。
- 同级一个用 2 空格、一个用 tab：`nobj-ref` 丢 B；`nobj-py` = `{"Outer":{"A":1},"B":"2"}`——**B 跑到顶层，且整数变成字符串**。
- 两级都用 tab：`nobj-ref` = `{"Outer":{"A":1,"B":2}}`（正常）；`nobj-py` = `{"A":"1","B":"2"}`——**父对象丢掉**，整数变字符串。

根因是实现层的计数口径不同：JS `src/nobj-parse.ts` 取 `match[1].length`（**tab 记 1 个字符**），
Python `py/nobj_core.py` 取 `len(s) - len(s.lstrip(" "))`（**tab 记 0**，因为它只剥空格）。
同一份 spec 因此在一个实现里"更深"、在另一个里"更浅"。

**模型侧**（读侧 `bench/model-read/out/ragged-en-1b.jsonl`、`ragged-zh-1b.jsonl`、`ragged-en-2b.jsonl`、`ragged-zh-2b.jsonl`；
写侧复制探针 `bench/model-write/out/indentcopy-1b.jsonl`、`indentcopy-2b.jsonl`）：

- **模型读参差缩进几乎无感**：英文 1B 五个臂（基准 / tab / 逐级变宽 / 逐级变窄 / 同级 tab-空格混用）**全部 88.9%**，
  其余档位差距 ≤5 pp 且多数不显著。
- **模型会忠实地把参差复制下来**：`rup` 臂在 1B **4/4 逐字复制成功**，可参考 reader 只认回 **3/6** 字段；
  `flat`（全部贴左）4/4 逐字成功、认回 **4/6**。也就是说**逐字复制正确 ≠ 数据完整**，损失发生在 reader 一侧。
- **模型会主动抹平制表符**：`tab` 臂里两级 tab 被写成一级（行首空白从 [1,2] 变成 [1,1]）；`mix` 臂只有 1B 1/4、2B 0/4 逐字成功，
  模型倾向于把混用"整理"成一种。

**待裁决**（改哪边都会改变另一实现的结果，所以先写裁决再动实现）：

- **路 A**：定义缩进单位并要求同级等宽——不等宽时 reader 必须产生**可报告状态**（现在的静默丢字段变显式）。
- **路 B**：明文宽容——不等宽即同级（取最近层或最小层）。代价：与 YAML 不一致，且"子比父浅"那种文档会毁掉真正的嵌套。
- **路 C**：core-0.1 明文**禁止** tab 缩进（照 YAML），只允许空格；`full` 档把 tab 宽容作为可选行为。

裁决前，这四条探针在报告里显示为 **open disagreement**，不计入 divergence。

## I-40（已钉住、已重测；留一个未裁决的设计问题）依赖的**默认开关**会渗进 ladder 的档位含义：0.2.0 把“在散文里定位 JSON”变成默认（截至 2026-12-01）

**怎么发现的**：发布 0.2.0 之后跑 `bench/tolerance/ladder.test.mts`，`brackets the NObj ladder ...` 那条红了——
L7（`channel: 'repair'`，note 写的是 "a general repair tool handed the raw bytes"）现在能读围栏里的 JSON。
探针显示 NObj 自己的 R5/R6 也在渗：

- `'{ Capital: Berlin } sure, and then: { Capital: Paris }'` 在 `profile: 'full'` 下给出 `Capital: Paris`——
  库的片段排名挑了后一个片段，**不是** NObj 被交给的那一段；
- `{ Country: France, Note: None }`（`Note` 未声明类型）给出 `Note: null`，而 NObj 的规范是
  “契约没指名类型的值按字面取文本”。

**为什么算缺陷**：ladder 的每一档是“生产者只需要遵守这些”的**契约声明**，档位含义只能由 NObj 的开关决定。
依赖的默认值决定的事若进了表，就等于宣告了一条没人申请过的容差；而 0.2.0 自己的 changelog 把
`locate`/`wrapArrays` 标成 BREAKING，说明“升级不改语义”这个假设不成立（`I-22` 是同一事故的测量版本，
`I-39` 是它的出处版本问题）。

**钉住了什么**：

- `src/options.ts` 的 `REPAIR_BASE` 把 NObj 依赖的 7 个依赖开关**写出来**：`locate:false`、`literals:false`、
  `wrapArrays:true`、`dangling:true`、`escapes:'json'`（2026-12-02 之前是 `json5`，被 I-41 改了）、
  `unescapedQuotes:'keep'`、`comments:false`。
  类型取它与依赖 `RepairOptions` 的交集：依赖改名/删开关就编译不过，而不是静默回到它的默认值。
  其中 `wrapArrays` 与 `escapes` 是**有意接受**的新行为（声明列表下的单个对象成一项；值里的 `\n`
  按换行读），因此 `test/nobj-json-repair-options.test.ts` 把这两条按行为钉住。
- `bench/tolerance/ladder.mts` 的 `REPAIR_BRACKET` 记下 bracket 是**哪个库的哪个版本**（`@isdk/json-repair@0.2.0`）。
  bracket 故意不传选项（测的就是它自己的默认值），所以版本就是它的含义：`repairBracketIssues()` 进了
  `rungIssues`，装了别的 minor 就拒绝跑仪器。
- `fences` 与 `locate` 的分工从此明确：读围栏只有 R3（`fences: extract`）一档，`locate:false` 保证上沿
  不会替 NObj 做这件事。

**已重测（2026-12-01 晚）**：12 份 ladder 报告按 `0.2.0+5dd9e86` 重新 derive，模型字节不变。结果干净：
NObj 自己的六档 L1–L6 **逐字段未变**（`paper/tables/ladder*.md` 与旧表逐字相同），只有括号档动了——
在两个带花括号的输出组上从 0.0 升到 81.3，另六组仍是 0.0（那些字节里没有花括号可找）。
所以 0.2.0 的改动对本文主张没有影响，对“括号那一行是什么意思”有：**论文 §4/§5.5 与 ladder 表注已改成
按 release 说话**（表注现在直接印 `@isdk/json-repair@0.2.0+5dd9e86`）。

**留给裁决的一件事**：要不要把 0.2.0 的“在散文/围栏里定位 JSON + 多片段按 schema 打分排序”当成 ladder 的
**新档**来测。测了就是一条新数字（并且要按 C2 的规矩说明它不是 NObj 的容差）；不测就维持现状：
`locate:false` 明写，并在 §4 与表注里说明这件事被排除在外。不要把两种语义塑在同一档里。

## I-41（2026-12-01 实测；裁决 D15）`escapes` 钉哪一档都改不了"能不能修"，能改的是**行通道在删字节**

**起点**：owner 问 `REPAIR_BASE.escapes` 该钉 `json5` 还是"最能修 LLM 输出"那一档。答案分两半，第二半才是缺陷。

**实测一：三档不改变能否产出。** 库里反斜杠在 `json5`/`json`/`raw` 下都是**结构性**字符（它保证后面那个字符
留在串里），所以值在哪结束与档位无关。五个破损样本（尾逗号、缺括号、`\d`、`\x41`、未闭合）在三档下**全部**
产出对象，没有一次抛错：`escapes` 不是容差开关，是**内容开关**。所以"最大修复"选不出答案，能选的只有
"哪个读法不改写模型写的字节"。

**实测二：这条轴在本仓语料里几乎不可观测。** `bench/model-read/out/*.jsonl` **8798 条真实模型输出里 0 个反斜杠**；
`bench/model-write/out` 3632 条记录里 263 条沾反斜杠，其中 **81% 是 `\"`(1020) 与 `\\`(921)**——三档对它们要么
一致、要么只有 `raw` 变；剩下 `\ `(397)、`\C`(34)、`\T`(22) 全是退化样本（`fid=false`、`parsed={}`，模型把
prompt 回显出来了），**哪一档都救不回 gold**。这与 P4 那条"转义产出率 0.0 次/条"（本文件 I-16 段）同一件事。

**实测三（这才是缺陷）：同一份字节，三条通道给三种值，而 core 档下 JS 还比 Python 少字节。**
`parsePrimitive` 最后一步无条件 `text.replace(/\\(.)/g, '$1')` —— 它本来只为 `x-sep` 的分隔符转义存在，
却作用在每个字符串值上：

| 输入（core-0.1） | `nobj-ref`（当时） | `nobj-py`（参考实现） |
| --- | --- | --- |
| `note: C:\Users` | `C:Users` | `C:\Users` |
| `note: line1\nline2` | `line1nline2`（**删了反斜杠却没解出换行**） | `line1\nline2` |
| `note: "say \"hi\""` | `say "hi"` | `say \"hi\"` |

语料里只有 `doc-11-xsep-escape` 一条沾反斜杠，所以这个洞没有被钉住。它的性质与 I-25 说的是同一件（走哪条
通道决定值），只是发生在**值层**；core 档下它还直接违反 I-21 的"最小实现可复现"。

**裁决 D15（判据侧 `OPEN-QUESTIONS.md D15`）**：反斜杠是内容；只有被一对外层引号包裹的值解**严格 JSON 定义**
的转义（`\" \\ \/ \b \f \n \r \t \uXXXX`）；JSON 不定义的（`\d`、`\C`、`\q`、`\x41`、`\alpha`）不解；
为切分而加的保护反斜杠在**切分处**消失（`L: a\;b;c` → `['a;b','c']`），其余照旧。

**落点**：`REPAIR_BASE.escapes` 从 `json5` 改 `json`（唯一与行通道同一条规则的档位：`'raw'` 会把 `"a\nb"`
退回两个字符、`"print(\"hi\")"` 留 `\"`，而同样字节若是合法 JSON 走 `JSON.parse` 就解码——同一转义两个意思）；
行通道的全局 unescape 删掉，改成 quoted 值走 `decodeJsonEscapes()`、切分后走 `unescapeSeparators()`；
`nobj_core.py` 加 `decode_json_escapes()`；语料 `cases/95-escapes.json` 10 条（core 6 条钉两实现必须同值，
full 4 条钉伪 JSON 通道与切分处）。钉行为的测试：`test/nobj-parse.escape.test.ts`、
`test/nobj-json-repair-options.test.ts`。

**代价**：`"C:\temp"` 仍读成 `C:`+制表符（`"C:\\temp"` 才是路径，没有哪个档能分辨），`"\x41"` 不再解成 `A`。
**测过的后果**：ladder 的 12 份输入字节里反斜杠 **0 个**（`bench/model-write/out/cd-*.jsonl` 与 `writer-1b/2b.jsonl`
逐字段扫过），模型读侧 8798 条也是 0 —— 所以数字不会动，动的只有 stamp；表与报告必须在干净树上重新 derive
（未提交时闸门直接 `REFUSED (not citable)`），紧跟着就是一个重新 derive 的提交。

**留给裁决的两件事**：

- 行通道要不要也把未定义转义**报出来**：伪 JSON 通道有依赖的 `invalid-escape`，行通道现在沉默（D6 只保证
  不抛错）。不报的话，同一条字节走哪条通道决定你**知不知道**它里有未定义转义。
- ladder 的 L7 括号档按库默认跑（`json5`），与 NObj 钉的 `json` 差一条规则：括号那一行与 NObj 各档在**沾
  反斜杠的字节上不可比**（现在没有这样的字节，所以表看起来齐平）。该不该写进 L7 的 note，在重新 derive 那个
  提交里定。
