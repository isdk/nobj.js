// SPDX-License-Identifier: Apache-2.0
// Writer-side run collector: model transcribes a record under a layout instruction.
// Raw text is always stored; readers are applied offline by grade.ts, so a scorer/reader change
// never requires re-running the model (this exact rule saved the read-side bench after 3 scorer bugs).

import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { ARM_LABEL, buildTasks, promptFor, WRITER_ARMS, type WriterArm } from './writer-tasks.ts'

type SamplingBlock = 'protocol' | 'replicate'
const SAMPLING: Record<SamplingBlock, Record<string, number>> = {
  protocol: { temperature: 0, top_p: 1, seed: 42 },
  replicate: { temperature: 0.7, top_p: 0.8, seed: 1337 },
}

interface Cfg {
  baseUrl: string
  model: string
  tasks: number
  arms: WriterArm[]
  corpora: ('plain' | 'hazard')[]
  blocks: SamplingBlock[]
  repeat: number
  maxTokens: number
  thinking: string
  out: string
  smoke: boolean
}

// accepts both `--x y` and `--x=y`: silently dropped options were a real bug class in this bench.
function arg(name: string, dflt?: string): string | undefined {
  const eq = process.argv.find(a => a.startsWith(`--${name}=`))
  if (eq) return eq.slice(name.length + 3)
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 ? process.argv[i + 1] : dflt
}

const cfg: Cfg = {
  baseUrl: arg('base-url', 'http://127.0.0.1:8082/v1')!,
  model: arg('model', 'MiniCPM5-1B-Q4_K_M')!,
  tasks: Number(arg('tasks', '8')),
  arms: (arg('arms', WRITER_ARMS.join(','))!).split(',').filter(Boolean) as WriterArm[],
  corpora: (arg('corpus', 'plain,hazard')!).split(',').filter(Boolean) as ('plain' | 'hazard')[],
  blocks: (arg('blocks', 'protocol')!).split(',').filter(Boolean) as SamplingBlock[],
  repeat: Number(arg('repeat', '1')),
  maxTokens: Number(arg('max-tokens', '900')),
  // MiniCPM5-1B is a reasoning canary: at max_tokens 900 it burned every token on
  // reasoning_content and returned content="" with finish_reason=length (64 rows, no error).
  // `/no_think` in the prompt does NOT stop it (reasoning kept growing). What works is the
  // template kwarg enable_thinking=false (and reasoning_effort=none). Applied identically to every
  // model in the run and recorded per row, so the comparison is never model-specific.
  thinking: arg('thinking', 'off'),
  out: arg('out', 'bench/model-write/out/writer.jsonl')!,
  smoke: process.argv.includes('--smoke'),
}

for (const a of cfg.arms) if (!WRITER_ARMS.includes(a)) { console.error(`unknown arm: ${a}`); process.exit(1) }

async function chat(body: any): Promise<{ text: string; error?: string; finish?: string | null; reasoning?: number }> {
  const key = process.env.BENCH_API_KEY ?? process.env.LLM_API_KEY
  const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}) },
    body: JSON.stringify(body),
  })
  if (!res.ok) return { text: '', error: `HTTP ${res.status}: ${(await res.text()).slice(0, 300)}` }
  const j: any = await res.json()
  const ch = j?.choices?.[0] ?? {}
  return {
    text: ch?.message?.content ?? '',
    finish: ch?.finish_reason ?? null,
    reasoning: (ch?.message?.reasoning_content ?? '').length,
  }
}

async function main() {
  const tasks = buildTasks(cfg.tasks, 'plain')
  const haz = buildTasks(cfg.tasks, 'hazard')
  const byCorpus: Record<string, typeof tasks> = { plain: tasks, hazard: haz }

  if (cfg.smoke) {
    for (const arm of cfg.arms) console.log(`\n--- prompt (${arm}, ${ARM_LABEL[arm]}) ---\n${promptFor(tasks[0], arm)}`)
    return
  }

  const rows: any[] = []
  let n = 0
  const t0 = Date.now()
  for (const corpus of cfg.corpora) {
    for (const arm of cfg.arms) {
      for (const block of cfg.blocks) {
        for (let rep = 0; rep < cfg.repeat; rep++) {
          for (const t of byCorpus[corpus]) {
            const body = {
              model: cfg.model,
              messages: [{ role: 'user', content: promptFor(t, arm) }],
              ...(cfg.thinking === 'off' ? { chat_template_kwargs: { enable_thinking: false }, reasoning_effort: 'none' } : {}),
              max_tokens: cfg.maxTokens,
              ...SAMPLING[block],
              ...(block === 'replicate' ? { seed: SAMPLING.replicate.seed! + rep } : {}),
            }
            const s = Date.now()
            const r = await chat(body)
            rows.push({
              task: t.id, entity: t.entity, arm, corpus, block, rep, model: cfg.model,
              gold: t.gold, input: t.input, raw: r.text, error: r.error ?? null,
              // truncation must be visible in the data: 64 rows with content="" and no error were
              // the symptom of not recording finish_reason.
              finish: r.finish ?? null, truncated: r.finish === 'length', reasoning_chars: r.reasoning ?? 0,
              thinking: cfg.thinking,
              chars: r.text.length, ms: Date.now() - s,
            })
            n++
            process.stdout.write(`\r[${String(n).padStart(3)}] ${corpus}/${arm} ${block} ${t.entity} chars=${r.text.length} ${Date.now() - s}ms   `)
          }
        }
      }
    }
  }
  console.log(`\n${n} calls in ${((Date.now() - t0) / 1000).toFixed(0)}s`)
  mkdirSync(dirname(cfg.out), { recursive: true })
  writeFileSync(cfg.out, rows.map(r => JSON.stringify(r)).join('\n') + '\n')
  console.log(`wrote ${cfg.out}`)
}

void main()
