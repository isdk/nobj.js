<!-- SPDX-License-Identifier: Apache-2.0 -->

# 试点结果（2026-11-07，canary tier = 本地 llama.cpp）

> **文件名说明**：本文件是逐轮的实验记录，其中的脚本名（以及正文里的命令行）是**当时**的名字，
> 没有跟着改名一起改（改了就不能对照当时的日志；直接复制会报找不到文件）。
> 套件现在按测量对象命名：`bench/nobj-stringify` → `bench/model-read`，
> `run.ts` → `collect.mts`，`score.ts` → `../lib/answer-score.mts`，`stats.ts` → `../lib/stats.mts`，
> `meta.ts` → `../lib/gguf-metadata.mts`（CLI `gguf-provenance.mts`），`tokens.ts` → `token-cost.mts`，
> `dumpfmt.ts` → `ppl-message-dump.mts`，`convppl.ts` → `ppl-key-conventions.mts`，`repair.ts` →
> `reader-upper-bound.mts`，`failcases.ts` → `failure-cases.mts`，`validate.ts` → `yaml-validity-gate.mts`，
> `pairwise.ts` → `pairwise-compare.mts`，`payloads.ts` / `records.ts` / `cs.ts` / `commonsense.ts` /
> `csrender.ts` / `render.ts` → `corpus-synthetic.mts` / `corpus-near-miss-records.mts` /
> `corpus-commonsense-records.mts` / `corpus-commonsense-facts.mts` / `record-set-arms-commonsense.mts` /
> `serialization-arms.mts`。当前名称见 `README.md` §2。

模型：`qwen3.8-flash-next-iq3_s`（本地 llama.cpp，n_ctx 262144），`temperature=0`，judge-free 判分。

## 1) 单记录、纯深度阶梯（`--depths 1,4,7 --items 3`，54 次调用）

| format | d1 | d4 | d7 | slope pp/层 | 平均字符数 |
| --- | --- | --- | --- | --- | --- |
| json | 100.0% | 100.0% | 100.0% | 0.0 | 340 |
| xml | 100.0% | 100.0% | 100.0% | 0.0 | 417 |
| yaml | 100.0% | 100.0% | 100.0% | 0.0 | 245 |
| yaml_hazard | 100.0% | 100.0% | 100.0% | 0.0 | 346 |
| nobj | 100.0% | 100.0% | 100.0% | 0.0 | 266 |
| prose | 100.0% | 100.0% | 100.0% | 0.0 | 271 |

## 2) 三记录干扰 + 属性绑定提问（`--records 3`，即目标记录 + 2 条近似诱饵，36 次调用）

同上：**六格式、三深度全部 100.0%，斜率 0.0**。

## 3) 处理组的有效性检查（不是稻草人的证据）

`tsx bench/model-read/validate.ts`：`yaml` 与 `yaml_hazard` 在三个深度下**都能被 js-yaml 按 YAML 1.2 解析**（hazard 用 anchors/alias、`<<` merge key、`|` block scalar、`!!str` 标签、裸 `yes/no`）。

## 4) 一个必须写进论文的格式重合事实

`nobj` 用 snake_case 键渲染时，与该形状的 plain YAML **逐字节相同**（`renderNobjSnake()` 作诊断保留）。所以"NObj vs YAML"在**安全子集**上没有对比度——对比度只存在于：显示名键（`Customer name:`）、`：`(U+FF1A) 全角冒号、`x-sep` 单行数组、空值缺键、未声明键位置。**论文必须主动承认这一点**，否则会被审稿人一枪打穿。

## 5) 结论：这一档位是天花板，不是阴性结果

本地这台中等量化模型把格式轴与深度轴**同时抹平**。含义不是"格式不重要"，而是：

- 在这个能力档位做"格式排名"会得到**全 null**，任何"NObj 比 JSON/YAML 好读"的主张在此都无法证伪；
- 这正是"大模型掩盖机制"的直接证据（与 Format Tax 自陈"近期闭源模型几乎无 tax"、arXiv 2607.09678 自陈"强 relay 全格式 ≥0.973"一致）。

## 6) 要拿到信号必须做的三件事（下一轮）

1. **更弱的档位**：1B–3B 量化模型（当前机器上只有这一个模型；需要用户启动 ollama 或提供 GGUF）。
2. **更难的读侧任务**：24+ 事实、深度 12、8+ 诱饵、二级绑定问题（"承运商是 X 的那单有多少件？"）、流式/截断输入。
3. **换到写侧臂**（更可能立刻有信号）：模型自由输出 → 严格解析 vs NObj reader 的**净字段准确率**。这条即使在强模型上也不会饱和，因为失败来自模型的真实毛刺与 reader 的歧义裁决，而不是来自"能不能读懂"。

复现：

```bash
tsx bench/model-read/dump.ts 1,4,7          # 只看处理组，不花模型调用
tsx bench/model-read/validate.ts            # YAML 处理组合法性
tsx bench/model-read/collect.mts --smoke         # 1 次调用冒烟
tsx bench/model-read/collect.mts --base-url http://127.0.0.1:8080/v1 \
  --model qwen3.8-flash-next-iq3_s --formats json,xml,yaml,yaml_hazard,nobj,prose \
  --depths 1,4,7 --items 3 --lang en --out bench/model-read/out/pilot-en.jsonl
# 加干扰与绑定：--records 3
```

---

# 第二轮（2026-11-07 晚）：ROCm canary 梯 + 采样协议 + 配对检验

## 环境（必须一起报告，否则数字不可比）

- llama.cpp `cf659f240`，自建 ROCm 后端：`-DGGML_HIP=ON -DAMDGPU_TARGETS=gfx1103 -DCMAKE_HIP_COMPILER=/opt/rocm/llvm/bin/clang++`
  （坑：本机 `/opt/rocm` 是 alternatives 软链，ROCm 7.2.4 的 cmake 里写死的 `/opt/rocm-7.2.4` 不存在，必须显式指定 clang++）
- GPU：Radeon 780M / `gfx1103`，`rocminfo` 可见；`-ngl 99` 全层 offload（日志确认 `device ROCm0`）
- **confound**：该 build 在 gfx1103 上 `Flash Attention over K/V rows` 被回落 CPU 并禁用（`resolve_fused_ops` 警告）→ 所有档位同一状态
- `-np 1 -c 8192`。之前 4B 档崩核（SIGABRT）的原因是默认并行槽位 × 16k 上下文在共享内存 iGPU 上撑爆
- 服务方式：单个 router server `--models-dir`，`POST /models/load {"model":"<别名>"}`（**别名不带 `.gguf`**，带文件名会 404），跑完 `/models/unload`

## 采样协议（本轮起写死）

| block | 参数 | 用途 |
| --- | --- | --- |
| `protocol`（主） | `temperature=0, top_p=1, seed=42` | 所有档位同一。归因用；不掺采样噪声 |
| `replicate` | `temperature=0.7, top_p=0.8, seed=1337+rep`，`--repeat 3` | 只用来量**噪声地板**（同格 3 seed 的 SD）与检查 greedy 是否假象 |

**"用各模型推荐值"这件事在本地做不了**：`general.sampling.*` 这些键在 llama.cpp 里只有定义（`src/llama-arch.cpp:191-198`），**没有任何地方读取**（`llama-model-saver.cpp` 里是注释掉的），而且 `meta.ts` 检查本机 MiniCPM5-1B / Qwen3.5-2B / Ministral-3-3B 的 GGUF，`author_recommended_sampling = null`。所以要用推荐值必须手工填表并记来源——否则就是我在编。

每条 JSONL 行都记录 `block / sampling / prov`（provenance：quant、arch、pre_tokenizer、chat_template 指纹、vocab、ctx），见 `meta.ts`。

## 结果：MiniCPM5-1B-Q4_K_M（1B canary；`--records 3 --facts 18 --depths 1,4,7 --items 2`；arm=bind）

`protocol`（greedy，每格式 108 个答案）：

| format | acc% ±95%CI | vs best（McNemar 配对 b/c，z） | d1 | d4 | d7 | slope pp/层 |
| --- | --- | --- | --- | --- | --- | --- |
| prose | 94.4 ±4.5 | (reference) | 94.4 | 94.4 | 94.4 | 0.00 |
| yaml | 93.5 ±4.8 | 2/1 z=0.58 n.s. | 97.2 | 88.9 | 94.4 | −0.46 |
| nobj | 92.6 ±5.1 | 2/0 z=1.41 n.s. | 94.4 | 88.9 | 94.4 | 0.00 |
| yaml_hazard | 92.6 ±5.1 | 2/0 z=1.41 n.s. | 94.4 | 88.9 | 94.4 | 0.00 |
| json | 88.9 ±6.0 | 10/4 z=1.60 n.s.(p≈.11) | 100.0 | 72.2 | 94.4 | −0.93 |
| xml | 85.2 ±6.7 | **12/2 z=2.67 p<0.01** | 94.4 | 77.8 | 83.3 | **−1.85** |

`replicate`（t=0.7 × 3 seed，每格式 324 个答案；噪声地板 **7.3 pp**）：
prose 94.4 ｜ yaml 92.6 ｜ nobj 90.7 ｜ json 88.9 ｜ xml 86.4 ｜ **yaml_hazard 82.7（d1=64.8%，38/0，z=6.16 p<0.01）**

## 这一轮能说什么、不能说什么

能说：

1. **1B 档有信号**，且配对检验能分辨：XML 显著差（greedy 与采样两个 block 都 p<0.01）。XML 的深度衰减也最陡（−1.85 pp/层）。marker 密度确实有代价。
2. **YAML 的危险在 feature 不在 depth**：anchors/alias、`<<` merge、`!!str`、block scalar、裸 `yes/no` 让 `yaml_hazard` 在 **d1** 掉到 64.8%（同一批事实、同一深度，只是换成 YAML 的"合法但反人类"写法）。
3. **greedy 会低估格式危害**：`yaml_hazard` 在 greedy 下与 nobj/yaml 无差异，在 t=0.7 下 p<0.01。单跑 `temperature=0` 的格式研究会漏掉这个。→ 两个 block 是必需的，不是奢侈。
4. **无结构最便宜**：prose 在两 block 都最好/并列最好，且深度斜率 0.00——"深度衰减"是**结构标记的属性**，不是内容属性。

不能说：

- **NObj 读侧不比 YAML 好**（92.6 vs 93.5，n.s.；而且 snake_case 版与 YAML 逐字节相同）。读侧对比没有 NObj 的位置。NObj 的主张只能落在**写侧/reader 侧 + 规范一致性**上。
- 样本量仍小（每格 2 个 payload）。下一步 `--items 6` 起，并把 `--repeat` 与配对检验保留。

## 复现

```bash
# 一个 router server，按档位加载
bash bench/model-read/ladder.sh MiniCPM5-1B-Q4_K_M.gguf Qwen3.5-2B-Q4_K_M.gguf Ministral-3-3B-Reasoning-2512-Q4_K_M.gguf
# 统计（不重跑模型）
npx tsx bench/model-read/analyze.mts bench/model-read/out/<tier>.jsonl --blocks=protocol,replicate --arm=bind
# 每个 checkpoint 的出处与作者声明采样
npx tsx bench/model-read/meta.ts ~/.local/share/ai/brain/<file>.gguf
```

---

# 第三轮（2026-11-07 深夜）：通识语料 + 三个自身 bug + 后端 A/B

## 0. 先记账：我之前的数字有伪重复（严重）

`run.ts` 里 `buildItems(i+1, depth)[0]` / `buildRecordSets(...)[0]` / `buildCS(...)[0]` **永远取第 0 个实例**。
所以 `--items 4` 实际只测了 **1 个 payload 重复 4 次**。上一节所有 `[95%CI]` 与 n=108/180 都是伪重复，
配对 McNemar 本身仍成立（同一 payload 跨格式配对是真的），但跨 payload 的外部效度=0。已修为 `[i]`。

另两个 bug（同一轮挖出）：

- **先验泄漏**：通识语料里个别"分配值"恰好等于真实值（`river=Seine`、`republic_year=1958`）→ 凭记忆也能答对。已按 `CS_PRIOR` 排除。
- **判分伪影**：gold `eleven` vs 答 `11 nights`；中文 gold `十一` vs 答 `11`。已在 `score.ts` 加
  中文数字与英文数词归一化 + "gold 是单原子数字时允许带单位"，并支持 `--rescore=1` **离线重打分**（不必重跑模型）。

## 1. 通识语料（你的建议）与泄漏对照

`commonsense.ts` + `cs.ts`：国家档案 15 槽（首都/官方语言/货币/大洲/最高峰/最长河/人口/面积/区号/象征动物/建国年/国旗颜色数 + 3 条长文本槽）。
两条设计规则：**(a) 值故意违反先验**（法国首都=柏林）；**(b) 长文本留在消息里，但问题的 gold 是短跨度**（"备注里水在多少度沸腾"→`78 degrees Celsius`）。
泄漏对照 `--leak`（不给消息）：四格式全部 **0.0%**（n=30 each）→ 这些题**必须读消息**才能答，没有参数记忆可抄。

## 2. 修正后的主结果（MiniCPM5-1B，CPU 后端，greedy，4 个真实 payload × 15 题 × 3 深度）

| 格式 | acc ±95%CI | 配对 vs prose（b/c, z） | d1 | d4 | d7 |
| --- | --- | --- | --- | --- | --- |
| prose | 92.2 ±4.0 | (ref) | 93.3 | 91.7 | 91.7 |
| **nobj**（显示名键 `Capital:` + `dossier_N:` 块） | **88.9 ±4.6** | 9/3 z=1.73 (p<.10) | 90.0 | 88.3 | 88.3 |
| json | 69.4 ±6.7 | 41/0 z=6.40 p<.01 | 68.3 | 70.0 | 70.0 |
| yaml_hazard | 68.3 ±6.7 | 44/1 z=6.41 p<.01 | 46.7 | 66.7 | 91.7 |
| xml | 61.7 ±7.0 | 55/0 z=7.42 p<.01 | 61.7 | 61.7 | 61.7 |
| **yaml**（snake 键 + `- ` 序列） | 56.7 ±7.2 | 64/0 z=8.00 p<.01 | 65.0 | 41.7 | 63.3 |
| **nobj_snake**（snake 键 + 块标签） | **42.2 ±7.1** | 90/0 z=9.49 p<.01 | 45.0 | 40.0 | 41.7 |

spread 50.0 pp；所有不一致都是**单向**（X/0），极强一致性。

**推翻我上一轮的结论**：之前说"NObj 读侧不比 YAML 好"（92.6 vs 93.5，n.s.）——那是 n=1 payload + 先验泄漏 + 判分伪影的产物。
修正后 nobj 88.9 vs yaml 56.7，差 32.2 pp，配对 64/0 反向为 0。

**最大因子是"键名是否贴合问题措辞"，不是结构标记**：同一布局下，显示名键（`Capital:` / `Official language:`）比
snake 键（`capital:` / `official_language:`）**高 46.7 pp**。机制候选：词形直接匹配问题的自然措辞 + 下划线连接词的 tokenizer 代价。
⚠️ 这必须用**平衡设计**验证（键自然/问题刻意 snake 化 交叉），否则只是"措辞重合"效应，不能算格式优势。
需要加测：`POST /tokenize` 记录每臂 token 数（llama-server 有这个端点）。

## 3. 中文臂（CJK 键 + 全角冒号 `：`）

prose 64.4 ±8.0 ｜ nobj_snake 26.7 ｜ nobj 20.0 ｜ yaml 12.6（spread 51.9 pp）
基线大幅低于英文（prose 64.4 vs 92.2，模型本身中文弱），且**键风格效应方向反转**（英文里中文/自然键赢，中文臂里英文 snake 键反而高 6.7 pp）。
→ 中文臂在做出任何主张前需要单独平衡设计（中文问题 × {中文键, 英文 snake 键, 中文自然键}）。

## 4. 后端 A/B（CPU vs Vulkan，同模型同网格同 greedy）

| 格式 | CPU | Vulkan |
| --- | --- | --- |
| json / nobj / prose / xml / yaml_hazard | 73.3 / 77.8 / 80.0 / 75.6 / 80.0 | **完全相同** |
| yaml | 75.0 | 63.3 |
| nobj_snake | 72.8 | 47.8（d1: 80→0） |
| spread：CPU 7.2 pp → Vulkan 32.2 pp。 | | |
| 即：**温度 0 的读数在 1B 档不是后端不变的**——同 prompt 下 argmax 近似并列被数值差异翻掉，级联成 20+ pp 的差。 | | |
| （注：这一组是修正前数据，保留就是为了展示后端敏感性。） | | |
| 速度：`llama-bench` 1B `tg256`：CPU 88.1 tok/s，Vulkan 120.0 tok/s（`Vulkan0: AMD Radeon 780M (RADV PHOENIX)`, 33.6 GiB）。 | | |
| ROCm 后端在 gfx1103 上：FA over K/V 被禁用 + 今天 3 次 GPU 复位（`MES might be in unrecoverable state`），不适合跑批量。 | | |

结论：**主测用 CPU（确定性、无驱动风险）**；Vulkan 用于提速与"后端稳健性"因子；每格必须至少 2 后端 + replicate block 复现，否则不进论文。

## 5. 复现

```bash
npx tsx bench/model-read/collect.mts --base-url http://127.0.0.1:8081/v1 --models T --corpus cs \
  --formats json,xml,yaml,yaml_hazard,nobj,nobj_snake,prose --depths 1,4,7 --items 4 --records 3 \
  --blocks protocol,replicate --repeat 2 --lang en --out bench/model-read/out/fixed-en-cpu.jsonl
npx tsx bench/model-read/collect.mts ... --corpus cs --leak ...           # 泄漏对照
npx tsx bench/model-read/analyze.mts out/fixed-en-cpu.jsonl --blocks=protocol --arm=cs
npx tsx bench/model-read/failcases.ts out/fixed-en-cpu.jsonl --corpus=cs --arm=cs --block=protocol --rescore=1
```

---

# 第四轮：把"不作答"和"答错"分开之后，结论变了

判分新增两个口径（`score.ts` 复述识别 + `analyze.mts --rescore=1`）：
`acc%` = 全部问题上的准确率（保守）；`acc|ans` = 只在**真的作答**的问题上算；`noans%` = 没有可用答案的比例
（答案行缺失，或**把问题原样复述一遍**）。复述判定经过验证：zh 臂里被标记的行 **100% 以问号结尾**，
关键词误伤 0 例（`nobj 90/135, yaml 105/135, nobj_snake 75/135, prose 0/135`）。

## 1. zh 的"分数太差"是协议失败，不是理解失败

MiniCPM5-1B，zh 臂（CJK 键 + 全角冒号 `：`），4 个真实 payload × 15 题 × 3 深度：

| 格式 | acc% | **noans%** | acc\|ans |
| --- | --- | --- | --- |
| prose | 64.4 | **0** | 64.4 |
| nobj_snake | 26.7 | 56 | 60.0 |
| nobj | 20.0 | 67 | 60.0 |
| yaml | 12.6 | 78 | 56.7 |

**给答案时，所有格式的理解力只差 7.7 pp（56.7–64.4）**；原先 51.9 pp 的"格式差距"几乎全是
"复述问题、不作答"。系统提示词是母语中文且明确写了"不要复述消息"——模型照样复述。

## 2. EN 同口径（greedy / 采样）

| 格式 | greedy acc | noans | acc\|ans | 采样 acc | noans | acc\|ans |
| --- | --- | --- | --- | --- | --- | --- |
| prose | 92.2 | 0 | 92.2 | 89.2 | 0 | 89.2 |
| yaml_hazard | 89.4 | 0 | 89.4 | 74.4 | 13 | 85.1 |
| nobj | 88.9 | 0 | 88.9 | 74.2 | 13 | 84.8 |
| nobj_snake | 84.4 | 0 | 84.4 | 69.2 | 17 | 83.0 |
| json | 83.9 | 8 | 91.5 | 83.6 | 4 | 87.2 |
| yaml | 82.8 | 0 | 82.8 | 65.0 | 17 | 78.0 |
| xml | 68.9 | 17 | 82.7 | 66.4 | 21 | 83.9 |

greedy 与采样的**排序不一样**（json greedy 第 5 / 采样第 1）→ 两个 block 都要报。
prose 在**任何档位、任何解码**下 noans 都是 0：自然散文能锁住答案协议，结构化风格会破坏它。

## 3. 规模阶梯（同语料同网格，Vulkan）

| 档位 | greedy spread | noans% | 采样 spread | noans% |
| --- | --- | --- | --- | --- |
| MiniCPM5-1B | 23.3 pp | 0–17 | 24.2 pp | 13–21（prose 0） |
| Qwen3.5-2B | **4.4 pp** | **全 0** | 5.9 pp | **全 0** |
| Qwen3.5-4B | **0.0 pp**（全 100%） | 0 | 0.0 pp | 0 |

泄漏对照在 2B 也是 **0.0%** → 2B/4B 的满分是真理解，不是记忆。格式效应**全部集中在 1B 档**。

## 4. 长度 vs 嵌套（回答"是不是文本太长"）

| 格式 | d1 tokens | d7 tokens | token 增长 | 深度斜率 pp/level | acc | 不作答 |
| --- | --- | --- | --- | --- | --- | --- |
| json | 522 | 660 | +26.4% | −3.33 | 83.9 | 8% |
| xml | 625 | 793 | +26.9% | −3.61 | 68.9 | 17% |
| yaml_hazard | 507 | 585 | +15.4% | +0.56 | 89.4 | 0% |
| nobj | 449 | 503 | +12.0% | −0.28 | 88.9 | 0% |
| nobj_snake | 431 | 485 | +12.5% | −0.83 | 84.4 | 0% |
| yaml | 420 | 474 | +12.9% | −0.56 | 82.8 | 0% |
| prose | 458 | 458 | **0.0%** | −0.28 | 92.2 | 0% |

描述性相关（n=7，不是因果）：`r(token增长, 深度斜率) = −0.79`、`r(d1 token 数, acc) = −0.72`、
`r(不作答率, acc) = −0.88`。
关键对照：**prose 的 token 数与深度无关（458 恒定）且准确率恒定 92.2** → "深度"本身不收费；
收费的是深度带来的 token/标记膨胀（json/xml +27%）。最强的预测变量是**不作答率**。

## 5. 键名风格（平衡设计：key_style × question_style）

1B / Vulkan / greedy，同布局只换键名（`nobj` 显示名 / `nobj_snake` / `nobj_verbose` 自解释长键）：

| 问题措辞 | display | snake | verbose |
| --- | --- | --- | --- |
| natural（"what is its capital?"） | **90.6** | 85.0 | 83.9 |
| fieldref（"what is written in the field `capital`?"） | **90.0** | 83.9 | 83.9 |

真实键名效应 **≈6 pp，且与问题措辞无关** → 不是"措辞重合"。（之前报的 46.7 pp 是判分伪影：
长键臂里模型复述问卷，旧解析器把复述当答案。）
token 代价：display 475 / snake 457 / verbose 601 → **自解释长键更贵且不更好**，
但它破坏答案协议最严重（旧口径下 verbose 臂 92% 的行在复述问卷）。

## 6. 失败实验（记录以免重复踩）

**whole-doc PPL 作为"离训练惯例多远"的探针：不可用。** 16 个臂 PPL 全在 1.17–1.22，差异落在 CI 内
（en prose 1.214 最高，xml 1.170 最低——与准确率完全无关）。原因：多份文档结构完全重复，
PPL 被"重复性"主导。改进方向（未做）：单文档 PPL + 只对分隔符/键名 token 计分，或"风格续写"探针
（给两条记录让模型续写第三条，测其产出能否被该风格的解析器读回）。

## 7. 后端（Vulkan 转正）

`Vulkan0: AMD Radeon 780M (RADV PHOENIX)`，1B `tg256`：**Vulkan 120.0 vs CPU 88.1 tok/s**。
今天 Vulkan 上 ~600 次调用无 GPU 复位；ROCm 同日 3 次 `MES unrecoverable`。
但 **greedy 读数不是后端不变的**（yaml 75.0→63.3、nobj_snake 72.8→47.8）→ 主测双后端 + replicate block。

## 8. 本轮修掉的自身 bug（累计 5 个）

1. 伪重复 `build*(i+1)[0]` → `[i]`（之前的 n 全是 1 个 payload 的复制）
2. 先验泄漏（分配值恰为真实值）→ 按 `CS_PRIOR` 排除
3. 数词/单位判分（`eleven` vs `11 nights`、`十一` vs `11`）
4. **复述当答案**（旧解析器 first-match-wins）→ 取最后一条短候选 + 复述记为未作答 + `noans%`/`acc|ans`
5. `analyze --rescore=1` / `failcases --rescore=1`：判分修复可离线重放，不必重跑模型

---

# 第五轮：键名 vs 措辞（一次自我推翻）

跑 `--qstyle` 时发现 **`Cfg.qstyle` 从未赋值**（`cfg.qstyle` 恒为 `undefined`），
并且 `run.ts` 的 `arg()` **只认 `--x y`、静默忽略 `--x=y`**。后果：标为 `fieldref` 的那次跑
其实是一次 `natural` 的**重复实验**。（已修：`arg()` 两种形式都认，`Cfg.qstyle` 已接上，
`--qstyle fieldref` 已用 `--smoke` 验证问题文本确实是 "what is written in the field \`capital\`?"；
JSONL 新增 `qstyle` 与 `questions[]` 字段供审计。）

用 `analyze.mts --maxitem=2` 把两次 `--items` 不同的跑限制到**同一 payload 子集**（items 0–2，n=135，同一判分器）：

| 条件 | nobj（显示名键） | nobj_snake | nobj_verbose（自解释长键） | 极差 |
| --- | --- | --- | --- | --- |
| natural 第 1 次 | 88.9 | 88.1 | 85.9 | 3.0 pp（全部 n.s.） |
| natural 第 2 次（重复） | 88.1 | 86.7 | 85.9 | 2.2 pp（全部 n.s.） |
| **fieldref（真臂）** | 80.7 | 80.0 | 77.8 | 2.9 pp（全部 n.s.） |

结论必须改三处：

1. **键名风格效应在 1B 上只有 2–3 pp，且不显著。** 之前报的「6 pp、`z=2.13 p<0.05`」来自 4 个 payload 的聚合，
   缩到 items 0–2 就消失 → 该效应**对 payload 抽样敏感**，不能当结论。
2. **提问措辞的效应比键名大且一致**：`fieldref`（措辞更长，且每题追加 "Answer with the value only."）
   把三个臂**整体压低约 7 pp**，排序不变。→ 措辞是共同偏移，不是键名交互。
3. **Vulkan greedy 的重测漂移很小**（同条件重复：88.9/88.1、88.1/86.7、85.9/85.9；配对不一致 7/6）。
   之前"读数后端不变性差（yaml 75.0→63.3）"的证据来自**已被伪重复作废**的旧数据，撤回；
   双后端仍然要做，但当前有效数据上漂移量级是 **1–2 pp**。

方法学教训（比结果更值钱）：

- **`--maxitem` 这类"同子集比较"开关必须有**，否则不同 `--items` 的两次跑无法对比；
- **判分修复后必须 `--rescore=1` 再对比**：直接读 JSONL 里存的 `correct` 会把旧判分当真相（本轮我就先踩了一次，
  得出 9.6% vs 83.9% 的自相矛盾数字）；
- **CLI 参数静默失效**要当作一类 bug 来防：任何"条件臂"都要把条件**写进输出行**（已加 `qstyle`、`questions[]`）。

---

# 第六轮：键名 × 措辞（8 payloads，n=360/格，配对）

设计：3 个键名臂（`nobj` 显示名 / `nobj_snake` / `nobj_verbose` 自解释长键）× 3 种提问措辞，
CS 语料 EN，`--records 3 --depths 1,4,7 --items 8`，Vulkan，protocol block。
第三措辞臂 `instr` = **自然问句 + 每题追加 "Answer with the value only."**（用来把「引用字段名」
与「重复指令」两个混淆拆开——`fieldref` 同时改了这两件事）。

| 键名风格 | natural | instr（+每题指令） | fieldref（引用字段名+指令） |
| --- | --- | --- | --- |
| 显示名 `Capital` | **91.7** | 52.8 | 73.9 |
| snake `capital` | 85.0 | 59.4 | 74.4 |
| 自解释长键 `country_capital_city` | 82.8 | 48.1 | **77.2** |
| 极差 | 8.9 pp | 11.4 pp | 3.3 pp |

配对检验（`pairwise.ts`，同 `(format,item,depth,idx)` 对齐）：

- **natural 内**：显示名 > snake `30/6 z=4.00 p<0.01`；显示名 > 长键 `35/3 z=5.19 p<0.01`
- **fieldref 内**：显示名 vs snake `19/21 n.s.`；显示名 **低于** 长键 `20/32 z=−1.66 p<0.10`
- **instr − natural**：显示名 `146/6 z=11.36`、snake `98/6 z=9.02`、长键 `131/6 z=10.68`，全部 p<0.01（−38.9 / −25.6 / −34.7 pp）
- **fieldref − instr**（引用字段名的净效应）：显示名 `30/106 z=−6.52`、snake `36/90 z=−4.81`、长键 `24/129 z=−8.49`，全部 p<0.01（+21.1 / +15.0 / +29.1 pp）

结论：

1. **措辞是比键名强得多的杠杆。** 每道题后面追加一句 "Answer with the value only." 单独就值 −25~−39 pp；
   而引用字段名反而**回补** +15~+29 pp。指令应该只在 system prompt 里说一次，**不要每问重复**。
2. **键名效应真实但依赖措辞**（第五轮的"自我推翻"是过度更正）：n=360 时 natural 下显示名优势 6.7~8.9 pp 且 p<0.01；
   到 fieldref 下优势消失甚至反转。→ NObj 的「见名知意显示键」不是无条件更好，它和**问句是否用自然语言**耦合。
3. **深度斜率也跟着措辞变**：显示名 natural −0.69 pp/层，fieldref −4.17，instr −3.89；长键在 fieldref 下斜率 0.00。

## 附：失败模式与「读取器可挽回上限」（`repair.ts`）

`instr` 臂典型输出：`Q1: 1963 / Q2: 1789 / Q3: lira / ...` —— 看着像"值都在、槽位绑定错位"。
用**同一个判分器**扫描回复的**每一行**做贪心匹配，测可挽回上限：

| 文件 | 臂 | positional% | 读取器上限% | binding gap |
| --- | --- | --- | --- | --- |
| key8-instr | nobj | 52.8 | 55.8 | **+3.1 pp** |
| key8-instr | nobj_snake / verbose | 59.4 / 48.1 | 60.0 / 49.2 | +0.6 / +1.1 |
| key8-natural | 三臂 | 91.7 / 85.0 / 82.8 | 相同 | 0.0–0.3 |
| key8-fieldref | 三臂 | 73.9 / 74.4 / 77.2 | 74.4 / 76.4 / 79.2 | +0.6–1.9 |
| fixed-zh（复述问题那次） | 四臂 | 12.6–64.4 | 相同 | **0.0** |

**读侧的容错读取几乎救不回来（0–3 pp）**：低分不是"抽取伪影"，是**答案根本不在回复里**。
（唯一的抽取伪影是我自己修掉的"复述当答案"，那才值几十 pp。）
→ **reader 的价值必须在写侧测**（模型产出畸形结构 → 严格解析 vs NObj reader），`bench/model-write/` 是主实验；
读侧只适合证伪。这条负结果值得单独写进论文，能挡掉"你的 reader 优势是判分器造成的"这一质疑。

---

# 第七轮：键名实验重做（我之前的 "verbose" 臂是坏的）

**bug #6**：`run.ts` 从未调用 `setVerboseKeys()` → `nobj_verbose` 走的是 `render.ts` 的 fallback
`${key}_value`。也就是说第六轮那张「自解释长键」表测的其实是 **`capital_value` 后缀臂**，
而不是 `country_capital_city`。同时 `CS_VERBOSE` 里写的是 `colors:` 而真实键是 `flag_colors`
→ 那一格退化成 `flag_colors_value`。两处已修。用户批评成立：`country_capital_city` 是我造的低频堆叠，
**"自解释" 与 "语料频率" 与 "长度" 是三根独立的轴**，之前被我压在一条轴上。

## 7.1 七臂设计（结构固定 = NObj，只改键名；自然措辞；n=360/格）

| 臂 | 键名例子 | token | acc% | vs 规范短键（McNemar） |
| --- | --- | --- | --- | --- |
| `nobj_opaque` | `attr_01` | 508.5 | **5.3** | `296/7 z=16.60 p<0.01` |
| `nobj_abbrev` | `cap`, `lang` | **418.5**（最短） | 69.2 | `68/9 z=6.72 p<0.01` |
| `nobj_rare` | `vernacular_tongue`, `vexillary_colour_count` | 604.5 | 78.1 | `51/24 z=3.12 p<0.01` |
| `nobj_snake` | `capital`（规范、短、自解释） | 457.5 | 85.6 | (reference) |
| `nobj_camel` | `officialLanguage` | 460.5 | 90.6 | `2/20 z=−3.84 p<0.01` |
| `nobj` | `Official language`（显示名） | 475.5 | 91.4 | `6/27 z=−3.66 p<0.01` |
| `nobj_verbose` | `country_capital_city`（低频堆叠） | 604.5 | **91.4** | `7/28 z=−3.55 p<0.01` |

极差 **86.1 pp**（第六轮报的是 8.9 pp，因为坏臂把真正的变量掩盖了）。

三条可直接写进设计规则：

1. **键名里的语义是主变量，长度不是。** 最短的 `attr_01`（482–536 token）只有 **5.3%**；
   第二短的 `cap` 只有 69.2%。占位符键 = 灾难。
2. **语料频率要区分「构词」和「用词」。** `country_capital_city` 这种低频**构词**不花钱（91.4，与最优臂持平）；
   但罕见**用词**（`vernacular_tongue`）值 −13.3 pp（78.1 vs 85.6，`z=3.12 p<0.01`）。
   两臂 **token 数完全相同（604.5）** → 直接排除"token 开销"解释，指向词频本身。
3. **命名法（camel / 显示名 / 下划线堆叠）是次要轴**：90.6–91.4，差别远小于"有没有语义"。

## 7.2 措辞 × 键名（修正版，n=360/格）

| 键名 | natural | instr（每题追加指令） | fieldref（引用字段名） |
| --- | --- | --- | --- |
| 显示名 | 91.4 | 53.6 | 73.9 |
| 规范短键 | 85.6 | 57.8 | 74.7 |
| 显式堆叠键 | 91.4 | **77.8** | 75.6 |

第六轮的"长键在 instr 下最差"是坏臂造成的假象。修正后结论**相反**：
显式堆叠键在指令噪声下最稳（instr 臂 77.8 vs 短键 57.8，`6/78 z=−7.86 p<0.01`，+20 pp），
在 fieldref 下三者持平。→ **显式键买的是鲁棒性**，不是平均准确率；规范短键对 prompt 噪声最脆弱。

## 7.3 又一個失败仪器（记录）

`convppl.ts`：单行真事实（`capital: Paris`）测键名的"语料惯例距离"——仍然不可用。
`attr_NN` 因为**可枚举**反而 PPL 最低（1.186 < snake 1.321 < camel 1.373），
PPL 测的是序列可预测性，不是词频惯例。`llama-tokenize --scores`（词表 unigram 分数）在本 build 不存在。
→ 本轮改用**行为轴**回答频率问题（`nobj_rare` vs `nobj_verbose`，token 数相同的对照），比造仪器更可靠。

---

# 第八轮：键名效应的规模分层 + 中文键名

## 8.1 七臂在 1B / 2B（EN，natural，n=360/格，同 payload）

| 键名臂 | 键名例子 | 1B acc% | 2B acc% | 2B 相对规范短键 |
| --- | --- | --- | --- | --- |
| `opaque` | `attr_01` | 5.3 | **63.3** | −32.5 pp（`118/1 z=10.73 p<0.01`） |
| `abbrev` | `cap` `lang` | 69.2 | 92.2 | −3.6 pp（`18/5 z=2.71 p<0.01`） |
| `rare` | `vernacular_tongue` | 78.1 | 94.7 | −1.1 n.s. |
| `snake` | `capital` | 85.6 | 95.8 | (reference) |
| `verbose` | `country_capital_city` | 91.4 | 94.7 | −1.1 n.s. |
| `display` | `Official language` | 91.4 | 93.6 | −2.2 pp（`8/0 z=2.83 p<0.01`） |
| `camel` | `officialLanguage` | 90.6 | 96.7 | +0.9 n.s. |

极差：1B **86.1 pp** → 2B **33.3 pp**。**关键分离**：

- **缩写、罕见用词 = 能力依赖**：规模一上去基本被吸收（69.2→92.2；78.1→94.7，后者在 2B 已 n.s.）。
- **键名没有语义 = 能力抗性问题**：`attr_01` 只从 5.3 升到 63.3，仍落后规范短键 **32.5 pp**，
  而且随深度恶化（77.5→60.8→51.7，斜率 −4.31 pp/级）。
  → 这不是"小模型读不懂"，是**输入本身不带可检索线索**，规模只能部分补救。

## 8.2 中文提问下的六臂（1B，n=360/格）

| 键名臂 | acc% | noans% | acc\|ans |
| --- | --- | --- | --- |
| `verbose`（英文堆叠键） | **41.4** | 33 | 62.1 |
| `nobj`（CJK 显示名 `首都`） | 24.7 | 67 | **74.2** |
| `cjkstack`（`国家首都城市`） | 20.3 | 71 | 69.5 |
| `snake`（`capital`） | 19.7 | 71 | 67.6 |
| `pinyin`（`shoudu`） | 16.1 | 13 | 18.4 |
| `opaque`（`attr_01`） | 12.8 | 21 | 16.1 |

**两条互相抵消的失败通道**（必须分开看，否则总分会骗人）：

- `acc|ans`（答了以后答对率）：CJK 键最好（74.2），英文键次之（62–68），
  **拼音键 18.4 / 占位符键 16.1 崩盘**。拼音对人可读、对模型不可检索 → 印证"语义必须以语料里出现过的形式给出"。
- `noans%`（根本没给出可用答案 = 答题协议失败）：CJK 键 67–71%，英文键 33%，拼音键 13%。
  → 中文键在 1B 上**更容易让模型不遵守答题格式**，总分被这一项压低。

## 8.3 三臂 @2B / 中文提问（控制实验）

| 键名臂 | acc% | noans% | vs CJK 显示名 |
| --- | --- | --- | --- |
| `nobj`（`首都`） | **91.9** | 0 | (reference) |
| `verbose`（`country_capital_city`） | 82.2 | 0 | −9.7 pp（`39/4 z=5.34 p<0.01`） |
| `opaque`（`attr_01`） | 47.5 | 0 | −44.4 pp（`165/5 z=12.27 p<0.01`） |

- 1B 的中文 `noans` 现象（67–71%）在 2B **完全消失** → 纯规模/协议现象，不是中文格式问题。
- 占位符键的惩罚在中文里更大（−44.4 pp vs 英文 −32.5 pp）→ **语义缺失的代价跨语言一致且不小**。
- 2B 中文下 **键语言应与提问语言一致**（中文键 91.9 > 英文键 82.2）；
  而 1B 中文下顺序反过来（英文堆叠键总分最高）——因为 1B 的瓶颈是答题协议，不是理解。
  → 用户提的"中英文键取决于语料"在 2B 成立，但它是**次级轴**（9.7 pp），远小于"键里有没有语义"（44.4 pp）。

## 8.4 键名设计规则（本轮可复现结论）

1. 键名必须带语义。占位符/编号键在 1B、2B、EN、ZH 全部崩（5.3 / 63.3 / 12.8 / 47.5），且随深度恶化。
2. 不要用缩写（`cap`/`lang`）。1B 上 −16.4 pp，2B 上仍有 −3.6 pp。
3. 罕见**构词**（`country_capital_city`）免费；罕见**用词**（`vexillary_colour_count`）在 1B 值 −13.3 pp，在 2B 归零。
4. 命名法（camel / 显示名 / 下划线）是次要轴（≤2 pp）。
5. 中文语境下键语言跟提问语言一致，收益 ~10 pp（2B）；但别为了这个牺牲语义清晰度。
6. 显式（长）键买的是**对 prompt 噪声的鲁棒性**：`instr` 臂下 77.8 vs 短键 57.8（+20 pp）。

---

## 2026-11-29：键名臂在第二个推理后端重放（`out/keys1b-en-cpu.jsonl`、`out/keys1b-en-cpu-rare.jsonl`）

```bash
npx tsx bench/model-read/collect.mts --base-url=http://127.0.0.1:8099/v1 --model=MiniCPM5-1B-Q4_K_M \
  --corpus cs --lang en --qstyle natural \
  --formats nobj,nobj_snake,nobj_abbrev,nobj_opaque,nobj_camel,nobj_verbose \
  --depths 1,4,7 --items 8 --records 3 --blocks protocol \
  --gguf ~/.local/share/ai/brain/MiniCPM5-1B-Q4_K_M.gguf --out bench/model-read/out/keys1b-en-cpu.jsonl
```

- 与 Vulkan 那一轮同条件：`msg_chars` 在 **168/168** 个 (format, depth, item) 单元完全相同 → 两轮只差服务栈，不差在问什么。
- 结果复现：极差 **85.6 pp**（Vulkan 86.1 pp）；`nobj_opaque` 两边都是 5.3；display/camel/verbose 90.3–90.8，
  snake 83.3，abbrev 68.3，rare 77.2。→ 论文里最大的一条读侧主张不再吊在一个后端上（`paper/tables/keyname-1b-cpu.md`）。
- 这一轮的行带采数戳（含 `/props` 读到的服务配置）；更早的轮次没有，引用它们仍然只能是"文件 sha + 协议"。

---

## 2026-11-29：register 臂——只改一行的标点（`out/register-{en,zh}-{1b,2b}.jsonl`）

假设（外部提出）："模型越小越依赖格式，越靠近后训练 register（连标点都算）的格式，输出质量越好。"
这一轮把"标点"单独拆出来：键、值、顺序、层级、问题全部不动，只换行分隔符/包裹方式。

```bash
npx tsx bench/model-read/collect.mts --base-url=http://127.0.0.1:8099/v1 --model=MiniCPM5-1B-Q4_K_M \
  --corpus cs --lang zh --qstyle natural --formats nobj,nobj_ascii,nobj_bullet,nobj_bold \
  --depths 1,4,7 --items 8 --records 3 --blocks protocol \
  --gguf ~/.local/share/ai/brain/MiniCPM5-1B-Q4_K_M.gguf --out bench/model-read/out/register-zh-1b.jsonl
npx tsx bench/model-read/token-cost.mts --base-url=... --formats nobj,nobj_ascii,... --langs en,zh \
  --json=bench/model-read/out/tokens-register.json   # 每个模型各存一份（各自的 tokenizer）
```

- **英文（1B）**：五个臂极差 **1.9 pp**，没有一个到 p<0.05。markdown 装饰不是 hazard：`- ` 0.6 pp、`**` 0.3 pp；
  给值加引号在 1B 是 −1.9 pp，在 2B 变成 **+1.7 pp** → 符号在层间翻转，这就是"小效应"的样子，照实写。
- **中文（两档都复现）**：把全角 `：` 换成 ASCII `:`，1B **−3.9 pp**（17/0 不一致对，z=3.50），2B **−1.4 pp**（z=2.24）。
  token 数：2B **+0.0%**（一样多），1B **+1.1%**（更多）→ 不是长度、不是标记密度，就是**语域**。
- 结论边界（论文 §5.8）：同一个"有标签通道"的布局内部，标点最多值 1.9 pp；跨布局族同一档位极差 50.0 pp。
  所以"贴近后训练 register"这条直觉方向对、粒度错：**按档位选布局族，按语言选标点**，别把预算花在 markdown 装饰上。
- **4B 补测（`out/register-en-4b.jsonl`、`out/register-zh-4b.jsonl`，Vulkan，greedy，items 8 / records 1）**：
  英文全臂 **100.0**（天花板，本身不含信息）；中文 **90.0**——没到顶、还有错可动——而全角/ASCII 冒号差是
  **0.0 pp**（无 discordant 对）。所以标点的敏感度是在"还有错可动"时就消失的，**不是天花板效应**；
  这与"格式轴按能力门控"同向，但**比命名效应退出得更早**（2B 的命名极差仍有 33.3 pp）。§5.8 现已写三档。

---

## 2026-11-29：缩进臂——左边距的"宽度"免费，"有没有"不免费（`out/indent3-*.jsonl`，表 `indentation`）

外部提出："空格缩进也值得测。" 新臂（`serialization-arms.mts`）：`nobj_ind0`（贴左）、`nobj_ind1`、
`nobj`（2 空格，参照）、`nobj_ind4`、`nobj_indtab`（制表符）、`yaml` / `yaml_ind4`。
键、值、顺序、层级、行标点全部不动，**只有承载层级的空白变**。
不变量有测试钉住：`bench/model-read/serialization-arms.test.mts`（去掉行首空白后逐字节相同；
`yaml_ind4` 经 js-yaml 解析为同一文档；`yaml-validity-gate` 也把它算进去）。

条件与格式表一致：`--corpus cs --records 3 --facts 15 --depths 1,4,7 --items 4`，greedy，每臂 n=180。
1B = **CPU**（与格式表的 1B 列同后端），2B/4B = Vulkan。

- **宽度免费**：{1,2,4 空格, tab} 相对 2 空格参照，1B 英文最大 1.7 pp、2B 英文 2.8 pp、中文两档 1.1 pp，
  全部不显著；唯一显著的那格是 2B 的 `yaml_ind4` **+2.8 pp（p<0.05）**（更宽反而更好）。
- **"有没有"不免费，且看语言**：贴左在**中文 1B 掉 10.6 pp**（5.6 vs 16.1，p<0.01）、2B **−3.9 pp**（p<0.01）；
  英文同臂 **+1.1 pp**（不显著）。而且贴左**更省 token**（1B 中文 −18.2%、2B 中文 −18.8%）→
  **越省 token 的那个渲染偏偏是失败的那个**，任何"长度解释"方向都反了。
- **YAML 在 1B 变贵不是边距造成的**：`yaml` 与 `yaml_ind4` 同为 **83.3**（完全一致），
  而同一档位的标签行布局 **88.9**（差 −5.6 pp，p<0.05）→ 成本属于**布局族**，与边距宽度无关。
- **每层成本不按宽度排序**：d7−d1 在 −1.7…−8.3 pp 之间跳、无单调关系；每格只有 60 题，故只当"无排序"读，
  不做斜率排名。
- **4B 英文全部 100.0**：这条轴在该档位不存在（与标点同）。
- **天花板警告**：先前一次 pilot 用 `--records 1`（payload 小得多，msg_chars≈570 vs ≈1530），1B 在所有臂都撞顶
  （`out/indent-en-1b.jsonl` 已保留）。所以正式轮改用与格式表相同的 payload 形状。

---

## 2026-11-29：参差缩进臂——模型对"同级不一致"无感（`out/ragged-en-1b.jsonl`、`out/ragged-zh-1b.jsonl`、`out/ragged-en-2b.jsonl`、`out/ragged-zh-2b.jsonl`，表 `indent-fidelity` 第一块）

外部提问："同一层字段一个缩进 2 空格、一个 3 空格、一个 4 空格，会被当成同一层吗？空格与 tab 混用呢？"
先把问题拆成三件事分别测：**模型读**（本节）、**模型重写**（见 `bench/model-write/RESULTS.md`）、
**reader 与 spec 怎么判**（见 `conformance/ISSUES.md` I-38）。

新臂（`serialization-arms.mts`）：`nobj_rup`（子级比兄弟深一格）、`nobj_rdown`（子级比父级更浅）、
`nobj_raggedmix`（同级兄弟交替用 2 空格与 tab），加上 `nobj_indtab` 作"全体一致用 tab"的对照。
不变量由 `bench/model-read/serialization-arms.test.mts` 钉住：**去掉行首空白后四个臂与 2 空格基准逐字节相同**，
且 ragged 臂确实在同一层出现多种宽度、`rdown` 确实出现"深行在浅行之前"。

条件与其他读侧表一致：`--corpus cs --qstyle natural --records 3 --items 4 --depths 1,4,7 --blocks protocol`，
greedy，每臂 n=180。1B = CPU（与格式表同后端），2B = Vulkan。token 由同一服务进程的 `/tokenize` 计数
（`out/tokens-ragged-1b.json`、`out/tokens-ragged-2b.json`）。

- **英文 1B：五个臂完全相同（88.9）**，McNemar 全部 z=0。
- **中文 1B**：基准只有 16.1，`rdown` **+5.0 pp（p<0.05）**、`raggedmix` +1.1（n.s.）、tab −0.6（n.s.）——
  在最难的块里"参差"反而略好，且跨档位不复现（2B 中文同一臂 −1.1 n.s.）。
- **英文 2B**：最大 −0.6（tab，n.s.）。**中文 2B**：`rup` **−2.2 pp（p<0.05）**，其余 n.s.。
- token 方向：一致 tab 在英文多花 6.5–8.2% token，混用臂 +0.5–5.7%；参差本身（`rup`/`rdown`）**不改变 token 数**，
  所以这些差异不可能来自长度。

结论（读侧）：**模型不需要"同级等宽"就能答对内容**。真正会因为同级不一致而丢数据的是 reader 端，
见写侧记录与 I-38。
