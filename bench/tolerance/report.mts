// SPDX-License-Identifier: Apache-2.0
/**
 * Renders RESULTS.md from a ladder run. Numbers enter the paper from HERE, never hand-copied from a
 * terminal — the rule the conformance side learned the hard way (conformance/ISSUES.md I-27, I-30).
 *
 * Run: pnpm bench:tolerance:report
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { execSync } from 'node:child_process'
import { LADDER } from './ladder.mts'
import type { LadderRun } from './collect.mts'

/** cell ids contain `|`, which would otherwise tear the markdown table apart */
const esc = (s: string) => s.replace(/\|/g, '\\|')

const dir = 'bench/tolerance/out'
const files = (readdirSync(dir).filter(f => f.startsWith('ladder-') && f.endsWith('.json')).sort())
if (!files.length) throw new Error(`${dir} has no ladder-*.json; run pnpm bench:tolerance first`)

const runs: LadderRun[] = files.flatMap(f => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')) as LadderRun[])
const sha = execSync('git rev-parse --short HEAD').toString().trim()
const rows: string[] = []

rows.push('# 宽容度阶梯结果（生成物，勿手改）')
rows.push('')
rows.push(`由 \`pnpm bench:tolerance && pnpm bench:tolerance:report\` 生成于 commit \`${sha}\`。`)
rows.push(`输入：${runs.map(r => `\`${r.file}\``).join(' ')}（共 ${runs.reduce((a, r) => a + r.provenance.rows, 0)} 条模型输出；`)
rows.push(`其中 ${runs.reduce((a, r) => a + r.provenance.fenced, 0)} 条以 \`\`\` 围栏开头、${runs.reduce((a, r) => a + r.provenance.strictJsonParses, 0)} 条能整体 \`JSON.parse\` ——`)
rows.push(`所以 L0/L7 那两列的 0 是这批字节的性质，不是 reader 的 bug。`)
rows.push(`同一批模型输出被 ${LADDER.length} 档 reader 重读 ——`)
rows.push('配对到字段级，所以档间差是 McNemar 配对差，不是两组独立均值。')
rows.push('')
rows.push('## 阶梯是什么')
rows.push('')
rows.push('| 档 | 加了什么宽容度 | 是生产吗 |')
rows.push('|---|---|---|')
for (const r of LADDER) rows.push(`| ${r.id} | ${r.label} | ${r.production ? '是' : r.channel === 'nobj' ? '否' : `括号（${r.channel}）`} |`)
rows.push('')

for (const run of runs) {
  const cells = [...new Set(run.cells.map(c => c.cell))]
  rows.push(`## ${run.file}`)
  rows.push('')
  rows.push('### 字段召回（%，每档 reader）')
  rows.push('')
  rows.push('| 组 | ' + LADDER.map(r => r.id).join(' | ') + ' |')
  rows.push('|---|' + LADDER.map(() => '---:').join('|') + '|')
  for (const cell of cells) {
    const vals = LADDER.map(r => (run.cells.find(c => c.cell === cell && c.rung === r.id)?.recall ?? NaN).toFixed(1))
    rows.push(`| ${esc(cell)} | ${vals.join(' | ')} |`)
  }
  rows.push('')
  rows.push('### 字段召回（%，键名**逐字**匹配 —— 按声明名索引的消费方看到的是这一行）')
  rows.push('')
  rows.push('| 组 | ' + LADDER.map(r => r.id).join(' | ') + ' |')
  rows.push('|---|' + LADDER.map(() => '---:').join('|') + '|')
  for (const cell of cells) {
    const vals = LADDER.map(r => (run.exactCells.find(c => c.cell === cell && c.rung === r.id)?.recall ?? NaN).toFixed(1))
    rows.push(`| ${esc(cell)} | ${vals.join(' | ')} |`)
  }
  rows.push('')
  rows.push('### 归一化红利（pp = 归一化匹配召回 − 逐字匹配召回）：让模型自己命名字段要付的价')
  rows.push('')
  rows.push('| 组 | ' + LADDER.map(r => r.id).join(' | ') + ' |')
  rows.push('|---|' + LADDER.map(() => '---:').join('|') + '|')
  for (const cell of cells) {
    const vals = LADDER.map(r => {
      const n = run.cells.find(c => c.cell === cell && c.rung === r.id)?.recall ?? NaN
      const e = run.exactCells.find(c => c.cell === cell && c.rung === r.id)?.recall ?? NaN
      return (n - e).toFixed(1)
    })
    rows.push(`| ${esc(cell)} | ${vals.join(' | ')} |`)
  }
  rows.push('')
  rows.push('### 档间配对差（召回 pp，`获得:失去` 为字段级不一致对，显著性来自 McNemar）')
  rows.push('')
  rows.push('| 组 | 档 | Δpp | 获得 | 失去 | 显著性 |')
  rows.push('|---|---|---:|---:|---:|---|')
  for (const d of run.deltas)
    rows.push(`| ${esc(d.cell)} | ${d.from}→${d.to} | ${d.deltaPp >= 0 ? '+' : ''}${d.deltaPp.toFixed(1)} | ${d.gained} | ${d.lost} | ${d.note} |`)
  rows.push('')
  rows.push('### 这一档对字段做了什么（不是"能不能解析"）')
  rows.push('')
  rows.push('| 组 | 档 | 获得 | 失去 | 值被改变 | 变对 | 变错 |')
  rows.push('|---|---|---:|---:|---:|---:|---:|')
  for (const d of run.distance)
    rows.push(`| ${esc(d.cell)} | ${d.from}→${d.to} | ${d.gained} | ${d.lost} | ${d.changed} | ${d.helped} | ${d.hurt} |`)
  rows.push('')
  rows.push('### 键名合规（在归一化**之前**统计）')
  rows.push('')
  rows.push('| 组 | 打出的键 | 逐字命中 | 只有归一化才命中 | 改名/发明 | 带 markdown 装饰（**另一轴**，与前三列可重叠） |')
  rows.push('|---|---:|---:|---:|---:|---:|')
  for (const c of run.compliance)
    rows.push(`| ${esc(c.cell)} | ${c.typed} | ${c.exact} | ${c.normalizedOnly} | ${c.invented} | ${c.decorated} |`)
  rows.push('')
}

const target = 'bench/tolerance/RESULTS.md'
if (!existsSync(target)) writeFileSync(target, '')
writeFileSync(target, rows.join('\n').trimEnd() + '\n')
console.log(`wrote ${target} (${runs.length} run(s), ${LADDER.length} rungs)`)
