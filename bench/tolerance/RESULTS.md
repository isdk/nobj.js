# 宽容度阶梯结果（生成物，勿手改）

由 `pnpm bench:tolerance && pnpm bench:tolerance:report` 生成。
`bench/model-write/out/writer-1b.jsonl`：采数时实现 commit `6fd0c4a`（clean）· 源指纹 `23c5a3bec747` · 评分代码 `c08e6ce473e1` · 判据 `df975949bb92` · 判据包 commit `6702d1a` · 生成器 `16dd270cdbfc` · 输入字节 sha `ec8f30e2d499`。
本次生成时 HEAD 是 `6fd0c4a`——与采数 commit 不同并不作废结果，但引用时要说清引用的是采数那一个。
输入：`bench/model-write/out/writer-1b.jsonl`（共 64 条模型输出；
其中 40 条以 ``` 围栏开头、0 条能整体 `JSON.parse` ——
所以 L0/L7 那两列的 0 是这批字节的性质，不是 reader 的 bug。
同一批模型输出被 8 档 reader 重读 ——
配对到字段级，所以档间差是 McNemar 配对差，不是两组独立均值。

## 阶梯是什么

| 档 | 加了什么宽容度 | 是生产吗 |
|---|---|---|
| L0 | strict JSON only | 括号（json） |
| L1 | core-0.1: line channel, declared labels | 否 |
| L2 | + label format folding | 否 |
| L3 | + fences are formatting | 否 |
| L4 | + emphasis is formatting | 否 |
| L5 | + pseudo-JSON is repaired — this is production `full` | 是 |
| L6 | + any key-shaped line is a boundary | 否 |
| L7 | + external JSON repair, bytes as-is | 括号（repair） |

## bench/model-write/out/writer-1b.jsonl

### 字段召回（%，每档 reader）

| 组 | L0 | L1 | L2 | L3 | L4 | L5 | L6 | L7 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| plain\|json | 0.0 | 75.0 | 75.0 | 81.3 | 81.3 | 81.3 | 81.3 | 0.0 |
| plain\|yaml | 0.0 | 56.3 | 56.3 | 62.5 | 62.5 | 62.5 | 75.0 | 0.0 |
| plain\|nobj | 0.0 | 75.0 | 75.0 | 75.0 | 75.0 | 75.0 | 75.0 | 0.0 |
| plain\|freeform | 0.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 0.0 |
| hazard\|json | 0.0 | 75.0 | 75.0 | 81.3 | 81.3 | 81.3 | 81.3 | 0.0 |
| hazard\|yaml | 0.0 | 50.0 | 50.0 | 50.0 | 50.0 | 50.0 | 62.5 | 0.0 |
| hazard\|nobj | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 |
| hazard\|freeform | 0.0 | 75.0 | 75.0 | 75.0 | 75.0 | 75.0 | 75.0 | 0.0 |

### 字段召回（%，键名**逐字**匹配 —— 按声明名索引的消费方看到的是这一行）

| 组 | L0 | L1 | L2 | L3 | L4 | L5 | L6 | L7 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| plain\|json | 0.0 | 75.0 | 75.0 | 81.3 | 81.3 | 81.3 | 81.3 | 0.0 |
| plain\|yaml | 0.0 | 56.3 | 56.3 | 62.5 | 62.5 | 62.5 | 75.0 | 0.0 |
| plain\|nobj | 0.0 | 75.0 | 75.0 | 75.0 | 75.0 | 75.0 | 75.0 | 0.0 |
| plain\|freeform | 0.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 0.0 |
| hazard\|json | 0.0 | 75.0 | 75.0 | 81.3 | 81.3 | 81.3 | 81.3 | 0.0 |
| hazard\|yaml | 0.0 | 18.8 | 50.0 | 50.0 | 50.0 | 50.0 | 62.5 | 0.0 |
| hazard\|nobj | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 |
| hazard\|freeform | 0.0 | 75.0 | 75.0 | 75.0 | 75.0 | 75.0 | 75.0 | 0.0 |

### 归一化红利（pp = 归一化匹配召回 − 逐字匹配召回）：让模型自己命名字段要付的价

| 组 | L0 | L1 | L2 | L3 | L4 | L5 | L6 | L7 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| plain\|json | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 |
| plain\|yaml | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 |
| plain\|nobj | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 |
| plain\|freeform | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 |
| hazard\|json | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 |
| hazard\|yaml | 0.0 | 31.3 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 |
| hazard\|nobj | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 |
| hazard\|freeform | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 |

### 档间配对差（召回 pp，`获得:失去` 为字段级不一致对，显著性来自 McNemar）

| 组 | 档 | Δpp | 获得 | 失去 | 显著性 |
|---|---|---:|---:|---:|---|
| plain\|json | L0→L1 | +75.0 | 96 | 0 | p<0.01 |
| plain\|json | L1→L2 | +0.0 | 0 | 0 | no discordant pairs |
| plain\|json | L2→L3 | +6.3 | 8 | 0 | p<0.01 |
| plain\|json | L3→L4 | +0.0 | 0 | 0 | no discordant pairs |
| plain\|json | L4→L5 | +0.0 | 0 | 0 | no discordant pairs |
| plain\|json | L5→L6 | +0.0 | 0 | 0 | no discordant pairs |
| plain\|json | L6→L7 | -81.3 | 0 | 104 | p<0.01 |
| plain\|yaml | L0→L1 | +56.3 | 72 | 0 | p<0.01 |
| plain\|yaml | L1→L2 | +0.0 | 0 | 0 | no discordant pairs |
| plain\|yaml | L2→L3 | +6.3 | 8 | 0 | p<0.01 |
| plain\|yaml | L3→L4 | +0.0 | 0 | 0 | no discordant pairs |
| plain\|yaml | L4→L5 | +0.0 | 0 | 0 | no discordant pairs |
| plain\|yaml | L5→L6 | +12.5 | 16 | 0 | p<0.01 |
| plain\|yaml | L6→L7 | -75.0 | 0 | 96 | p<0.01 |
| plain\|nobj | L0→L1 | +75.0 | 96 | 0 | p<0.01 |
| plain\|nobj | L1→L2 | +0.0 | 0 | 0 | no discordant pairs |
| plain\|nobj | L2→L3 | +0.0 | 0 | 0 | no discordant pairs |
| plain\|nobj | L3→L4 | +0.0 | 0 | 0 | no discordant pairs |
| plain\|nobj | L4→L5 | +0.0 | 0 | 0 | no discordant pairs |
| plain\|nobj | L5→L6 | +0.0 | 0 | 0 | no discordant pairs |
| plain\|nobj | L6→L7 | -75.0 | 0 | 96 | p<0.01 |
| plain\|freeform | L0→L1 | +100.0 | 128 | 0 | p<0.01 |
| plain\|freeform | L1→L2 | +0.0 | 0 | 0 | no discordant pairs |
| plain\|freeform | L2→L3 | +0.0 | 0 | 0 | no discordant pairs |
| plain\|freeform | L3→L4 | +0.0 | 0 | 0 | no discordant pairs |
| plain\|freeform | L4→L5 | +0.0 | 0 | 0 | no discordant pairs |
| plain\|freeform | L5→L6 | +0.0 | 0 | 0 | no discordant pairs |
| plain\|freeform | L6→L7 | -100.0 | 0 | 128 | p<0.01 |
| hazard\|json | L0→L1 | +75.0 | 96 | 0 | p<0.01 |
| hazard\|json | L1→L2 | +0.0 | 0 | 0 | no discordant pairs |
| hazard\|json | L2→L3 | +6.3 | 8 | 0 | p<0.01 |
| hazard\|json | L3→L4 | +0.0 | 0 | 0 | no discordant pairs |
| hazard\|json | L4→L5 | +0.0 | 0 | 0 | no discordant pairs |
| hazard\|json | L5→L6 | +0.0 | 0 | 0 | no discordant pairs |
| hazard\|json | L6→L7 | -81.3 | 0 | 104 | p<0.01 |
| hazard\|yaml | L0→L1 | +50.0 | 64 | 0 | p<0.01 |
| hazard\|yaml | L1→L2 | +0.0 | 16 | 16 | n.s. |
| hazard\|yaml | L2→L3 | +0.0 | 0 | 0 | no discordant pairs |
| hazard\|yaml | L3→L4 | +0.0 | 0 | 0 | no discordant pairs |
| hazard\|yaml | L4→L5 | +0.0 | 0 | 0 | no discordant pairs |
| hazard\|yaml | L5→L6 | +12.5 | 16 | 0 | p<0.01 |
| hazard\|yaml | L6→L7 | -62.5 | 0 | 80 | p<0.01 |
| hazard\|nobj | L0→L1 | +0.0 | 0 | 0 | no discordant pairs |
| hazard\|nobj | L1→L2 | +0.0 | 0 | 0 | no discordant pairs |
| hazard\|nobj | L2→L3 | +0.0 | 0 | 0 | no discordant pairs |
| hazard\|nobj | L3→L4 | +0.0 | 0 | 0 | no discordant pairs |
| hazard\|nobj | L4→L5 | +0.0 | 0 | 0 | no discordant pairs |
| hazard\|nobj | L5→L6 | +0.0 | 0 | 0 | no discordant pairs |
| hazard\|nobj | L6→L7 | +0.0 | 0 | 0 | no discordant pairs |
| hazard\|freeform | L0→L1 | +75.0 | 96 | 0 | p<0.01 |
| hazard\|freeform | L1→L2 | +0.0 | 0 | 0 | no discordant pairs |
| hazard\|freeform | L2→L3 | +0.0 | 0 | 0 | no discordant pairs |
| hazard\|freeform | L3→L4 | +0.0 | 0 | 0 | no discordant pairs |
| hazard\|freeform | L4→L5 | +0.0 | 0 | 0 | no discordant pairs |
| hazard\|freeform | L5→L6 | +0.0 | 0 | 0 | no discordant pairs |
| hazard\|freeform | L6→L7 | -75.0 | 0 | 96 | p<0.01 |

### 这一档对字段做了什么（不是"能不能解析"）

| 组 | 档 | 获得 | 失去 | 值被改变 | 变对 | 变错 |
|---|---|---:|---:|---:|---:|---:|
| plain\|json | L0→L1 | 104 | 0 | 0 | 96 | 0 |
| plain\|json | L1→L2 | 0 | 0 | 0 | 0 | 0 |
| plain\|json | L2→L3 | 16 | 0 | 8 | 8 | 0 |
| plain\|json | L3→L4 | 0 | 0 | 0 | 0 | 0 |
| plain\|json | L4→L5 | 0 | 0 | 0 | 0 | 0 |
| plain\|json | L5→L6 | 0 | 0 | 0 | 0 | 0 |
| plain\|json | L6→L7 | 0 | 120 | 0 | 0 | 104 |
| plain\|yaml | L0→L1 | 96 | 0 | 0 | 72 | 0 |
| plain\|yaml | L1→L2 | 0 | 0 | 0 | 0 | 0 |
| plain\|yaml | L2→L3 | 0 | 0 | 8 | 8 | 0 |
| plain\|yaml | L3→L4 | 0 | 0 | 0 | 0 | 0 |
| plain\|yaml | L4→L5 | 0 | 0 | 0 | 0 | 0 |
| plain\|yaml | L5→L6 | 32 | 0 | 16 | 16 | 0 |
| plain\|yaml | L6→L7 | 0 | 128 | 0 | 0 | 96 |
| plain\|nobj | L0→L1 | 104 | 0 | 0 | 96 | 0 |
| plain\|nobj | L1→L2 | 0 | 0 | 0 | 0 | 0 |
| plain\|nobj | L2→L3 | 0 | 0 | 0 | 0 | 0 |
| plain\|nobj | L3→L4 | 0 | 0 | 0 | 0 | 0 |
| plain\|nobj | L4→L5 | 0 | 0 | 0 | 0 | 0 |
| plain\|nobj | L5→L6 | 0 | 0 | 0 | 0 | 0 |
| plain\|nobj | L6→L7 | 0 | 104 | 0 | 0 | 96 |
| plain\|freeform | L0→L1 | 128 | 0 | 0 | 128 | 0 |
| plain\|freeform | L1→L2 | 0 | 0 | 0 | 0 | 0 |
| plain\|freeform | L2→L3 | 0 | 0 | 0 | 0 | 0 |
| plain\|freeform | L3→L4 | 0 | 0 | 0 | 0 | 0 |
| plain\|freeform | L4→L5 | 0 | 0 | 0 | 0 | 0 |
| plain\|freeform | L5→L6 | 0 | 0 | 0 | 0 | 0 |
| plain\|freeform | L6→L7 | 0 | 128 | 0 | 0 | 128 |
| hazard\|json | L0→L1 | 104 | 0 | 0 | 96 | 0 |
| hazard\|json | L1→L2 | 0 | 0 | 0 | 0 | 0 |
| hazard\|json | L2→L3 | 16 | 0 | 8 | 8 | 0 |
| hazard\|json | L3→L4 | 0 | 0 | 0 | 0 | 0 |
| hazard\|json | L4→L5 | 0 | 0 | 0 | 0 | 0 |
| hazard\|json | L5→L6 | 0 | 0 | 0 | 0 | 0 |
| hazard\|json | L6→L7 | 0 | 120 | 0 | 0 | 104 |
| hazard\|yaml | L0→L1 | 96 | 0 | 0 | 64 | 0 |
| hazard\|yaml | L1→L2 | 8 | 16 | 24 | 16 | 16 |
| hazard\|yaml | L2→L3 | 0 | 0 | 8 | 0 | 0 |
| hazard\|yaml | L3→L4 | 0 | 0 | 0 | 0 | 0 |
| hazard\|yaml | L4→L5 | 0 | 0 | 0 | 0 | 0 |
| hazard\|yaml | L5→L6 | 16 | 0 | 16 | 16 | 0 |
| hazard\|yaml | L6→L7 | 0 | 104 | 0 | 0 | 80 |
| hazard\|nobj | L0→L1 | 0 | 0 | 0 | 0 | 0 |
| hazard\|nobj | L1→L2 | 0 | 0 | 0 | 0 | 0 |
| hazard\|nobj | L2→L3 | 0 | 0 | 0 | 0 | 0 |
| hazard\|nobj | L3→L4 | 0 | 0 | 0 | 0 | 0 |
| hazard\|nobj | L4→L5 | 0 | 0 | 0 | 0 | 0 |
| hazard\|nobj | L5→L6 | 0 | 0 | 0 | 0 | 0 |
| hazard\|nobj | L6→L7 | 0 | 0 | 0 | 0 | 0 |
| hazard\|freeform | L0→L1 | 104 | 0 | 0 | 96 | 0 |
| hazard\|freeform | L1→L2 | 0 | 0 | 0 | 0 | 0 |
| hazard\|freeform | L2→L3 | 0 | 0 | 0 | 0 | 0 |
| hazard\|freeform | L3→L4 | 0 | 0 | 0 | 0 | 0 |
| hazard\|freeform | L4→L5 | 0 | 0 | 0 | 0 | 0 |
| hazard\|freeform | L5→L6 | 0 | 0 | 0 | 0 | 0 |
| hazard\|freeform | L6→L7 | 0 | 104 | 0 | 0 | 96 |

### 键名合规（在归一化**之前**统计）

| 组 | 打出的键 | 逐字命中 | 只有归一化才命中 | 改名/发明 | 带 markdown 装饰（**另一轴**，与前三列可重叠） |
|---|---:|---:|---:|---:|---:|
| plain\|json | 80 | 80 | 0 | 0 | 80 |
| plain\|yaml | 128 | 0 | 96 | 32 | 0 |
| plain\|nobj | 80 | 80 | 0 | 0 | 0 |
| plain\|freeform | 104 | 104 | 0 | 0 | 0 |
| hazard\|json | 80 | 80 | 0 | 0 | 80 |
| hazard\|yaml | 104 | 0 | 88 | 16 | 0 |
| hazard\|nobj | 0 | 0 | 0 | 0 | 0 |
| hazard\|freeform | 80 | 80 | 0 | 0 | 0 |
