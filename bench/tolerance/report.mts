// SPDX-License-Identifier: Apache-2.0
/**
 * Renders RESULTS.md from a ladder run. Numbers enter the paper from HERE, never hand-copied from a
 * terminal — the rule the conformance side learned the hard way (conformance/ISSUES.md I-27, I-30).
 *
 * Run: pnpm bench:tolerance:report
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { execSync } from 'node:child_process'
import { basename } from 'node:path'
import { corpusSha } from '@isdk/nobj-conformance'
import { depDrift, storedStaleness } from '../../conformance/provenance.ts'
import { implDeps } from '../../conformance/stamps.ts'
import { LADDER } from './ladder.mts'
import type { LadderRun } from './collect.mts'

/** cell ids contain `|`, which would otherwise tear the markdown table apart */
const esc = (s: string) => s.replace(/\|/g, '\\|')

const dir = 'bench/tolerance/out'

/**
 * Render RESULTS.md from recorded ladder runs.
 *
 * The commit printed here used to be `git rev-parse HEAD` at render time — a report generated
 * yesterday's numbers under today's checkout claimed to belong to today's code. Now the runs
 * themselves carry what they were scored against, and a set that cannot be cited stops the run.
 */
export function render(
  runs: LadderRun[],
  /** `deps`: the dependency code this render is reading the recorded replies with */
  current: { corpus: string; commit: string; deps?: Record<string, string> },
  /** overridable so the byte check can be tested without touching the recorded replies */
  hashOf: (file: string) => string | null = (file) =>
    existsSync(file) ? createHash('sha256').update(readFileSync(file)).digest('hex') : null
): { lines: string[]; refused: string[]; uncheckable: string[] } {
  const refused: string[] = []
  const uncheckable: string[] = []
  for (const r of runs) {
    const problems = storedStaleness(r.code, current)
    if (!r.inputSha) problems.push('这批数字没有记录输入字节的 sha256：不知道是哪一批模型输出被跑的')
    else {
      const now = hashOf(r.file)
      if (now === null)
        uncheckable.push(
          `\`${r.file}\` 不在本地：字节 sha \`${r.inputSha.slice(0, 12)}\` 只能当引用凭据，当场核对不了（模型输出要重新调用模型才有）`
        )
      else if (now !== r.inputSha)
        problems.push(
          `模型输出字节已变：这批数字来自 sha \`${r.inputSha.slice(0, 12)}\`，磁盘上现在是 \`${now.slice(0, 12)}\` — 重新采集`
        )
    }
    if (problems.length) refused.push(`\`${r.file}\`: ${problems.join('; ')}`)
  }
  if (refused.length) return { lines: [], refused, uncheckable }
  const sha = current.commit
  const rows: string[] = []

  rows.push('# 宽容度阶梯结果（生成物，勿手改）')
  rows.push('')
  rows.push(`由 \`pnpm bench:tolerance && pnpm bench:tolerance:report\` 生成。`)
  for (const r of runs) {
    const c = r.code!
    rows.push(
      `\`${r.file}\`：采数时实现 commit \`${c.commit}\`（${c.dirtyPaths.length ? '**未提交**' : 'clean'}）· 源指纹 \`${c.srcSha.slice(0, 12)}\` · 评分代码 \`${c.scorerSha.slice(0, 12)}\` · 判据 \`${c.corpus.slice(0, 12)}\` · 判据包 commit \`${c.suite.commit}\` · 生成器 \`${c.suite.sha.slice(0, 12)}\` · 输入字节 sha \`${r.inputSha!.slice(0, 12)}\`。`
    )
    // I-39: the ladder's readers call a repair library that lives in its own repository. A stamp that
    // names only a version string does not say which of that library's commits read these bytes, and a
    // stamp cannot be repaired after the fact — so the difference is printed instead of being implied.
    for (const note of depDrift(c.deps, current.deps ?? {})) rows.push(`**依赖出处**：${note}。`)
  }
  rows.push(
    `本次生成时 HEAD 是 \`${sha}\`——与采数 commit 不同并不作废结果，但引用时要说清引用的是采数那一个。`
  )
  rows.push(
    `输入：${runs.map((r) => `\`${r.file}\``).join(' ')}（共 ${runs.reduce((a, r) => a + r.provenance.rows, 0)} 条模型输出；`
  )
  rows.push(
    `其中 ${runs.reduce((a, r) => a + r.provenance.fenced, 0)} 条以 \`\`\` 围栏开头、${runs.reduce((a, r) => a + r.provenance.strictJsonParses, 0)} 条能整体 \`JSON.parse\` ——`
  )
  rows.push(`所以 L0/L7 那两列的 0 是这批字节的性质，不是 reader 的 bug。`)
  rows.push(`同一批模型输出被 ${LADDER.length} 档 reader 重读 ——`)
  rows.push('配对到字段级，所以档间差是 McNemar 配对差，不是两组独立均值。')
  rows.push('')
  rows.push('## 阶梯是什么')
  rows.push('')
  rows.push('| 档 | 加了什么宽容度 | 是生产吗 |')
  rows.push('| --- | --- | --- |')
  for (const r of LADDER)
    rows.push(
      `| ${r.id} | ${r.label} | ${r.production ? '是' : r.channel === 'nobj' ? '否' : `括号（${r.channel}）`} |`
    )
  rows.push('')

  for (const run of runs) {
    const cells = [...new Set(run.cells.map((c) => c.cell))]
    rows.push(`## ${run.file}`)
    rows.push('')
    rows.push('### 字段召回（%，每档 reader）')
    rows.push('')
    rows.push('| 组 | ' + LADDER.map((r) => r.id).join(' | ') + ' |')
    rows.push('| --- | ' + LADDER.map(() => '---:').join(' | ') + ' |')
    for (const cell of cells) {
      const vals = LADDER.map((r) =>
        (run.cells.find((c) => c.cell === cell && c.rung === r.id)?.recall ?? NaN).toFixed(1)
      )
      rows.push(`| ${esc(cell)} | ${vals.join(' | ')} |`)
    }
    rows.push('')
    rows.push('### 字段召回（%，键名**逐字**匹配 —— 按声明名索引的消费方看到的是这一行）')
    rows.push('')
    rows.push('| 组 | ' + LADDER.map((r) => r.id).join(' | ') + ' |')
    rows.push('| --- | ' + LADDER.map(() => '---:').join(' | ') + ' |')
    for (const cell of cells) {
      const vals = LADDER.map((r) =>
        (run.exactCells.find((c) => c.cell === cell && c.rung === r.id)?.recall ?? NaN).toFixed(1)
      )
      rows.push(`| ${esc(cell)} | ${vals.join(' | ')} |`)
    }
    rows.push('')
    rows.push('### 归一化红利（pp = 归一化匹配召回 − 逐字匹配召回）：让模型自己命名字段要付的价')
    rows.push('')
    rows.push('| 组 | ' + LADDER.map((r) => r.id).join(' | ') + ' |')
    rows.push('| --- | ' + LADDER.map(() => '---:').join(' | ') + ' |')
    for (const cell of cells) {
      const vals = LADDER.map((r) => {
        const n = run.cells.find((c) => c.cell === cell && c.rung === r.id)?.recall ?? NaN
        const e = run.exactCells.find((c) => c.cell === cell && c.rung === r.id)?.recall ?? NaN
        return (n - e).toFixed(1)
      })
      rows.push(`| ${esc(cell)} | ${vals.join(' | ')} |`)
    }
    rows.push('')
    rows.push('### 档间配对差（召回 pp，`获得:失去` 为字段级不一致对，显著性来自 McNemar）')
    rows.push('')
    rows.push('| 组 | 档 | Δpp | 获得 | 失去 | 显著性 |')
    rows.push('| --- | --- | ---: | ---: | ---: | --- |')
    for (const d of run.deltas)
      rows.push(
        `| ${esc(d.cell)} | ${d.from}→${d.to} | ${d.deltaPp >= 0 ? '+' : ''}${d.deltaPp.toFixed(1)} | ${d.gained} | ${d.lost} | ${d.note} |`
      )
    rows.push('')
    rows.push('### 这一档对字段做了什么（不是"能不能解析"）')
    rows.push('')
    rows.push('| 组 | 档 | 获得 | 失去 | 值被改变 | 变对 | 变错 |')
    rows.push('|---|---|---:|---:|---:|---:|---:|')
    for (const d of run.distance)
      rows.push(
        `| ${esc(d.cell)} | ${d.from}→${d.to} | ${d.gained} | ${d.lost} | ${d.changed} | ${d.helped} | ${d.hurt} |`
      )
    rows.push('')
    rows.push('### 键名合规（在归一化**之前**统计）')
    rows.push('')
    rows.push(
      '| 组 | 打出的键 | 逐字命中 | 只有归一化才命中 | 改名/发明 | 带 markdown 装饰（**另一轴**，与前三列可重叠） |'
    )
    rows.push('|---|---:|---:|---:|---:|---:|')
    for (const c of run.compliance)
      rows.push(
        `| ${esc(c.cell)} | ${c.typed} | ${c.exact} | ${c.normalizedOnly} | ${c.invented} | ${c.decorated} |`
      )
    rows.push('')
  }

  return { lines: rows, refused: [], uncheckable }
}

if (process.argv[1] && basename(process.argv[1]) === 'report.mts') {
  const target = 'bench/tolerance/RESULTS.md'
  const files = readdirSync(dir)
    .filter((f) => f.startsWith('ladder-') && f.endsWith('.json'))
    .sort()
  if (!files.length) throw new Error(`${dir} has no ladder-*.json; run pnpm bench:tolerance first`)
  const runs = files.flatMap((f) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')) as LadderRun[])
  const { lines, refused } = render(runs, {
    corpus: corpusSha(),
    commit: execSync('git rev-parse --short HEAD').toString().trim(),
    deps: implDeps(),
  })
  if (refused.length) {
    for (const r of refused) console.error(`不可引用：${r}`)
    console.error('RESULTS.md 不写：这批数字来自未提交的代码或已变的判据 —— 提交后重跑 pnpm bench:tolerance')
    process.exit(1)
  }
  writeFileSync(target, lines.join('\n').trimEnd() + '\n')
  console.log(`wrote ${target} (${runs.length} run(s), ${LADDER.length} rungs)`)
}
