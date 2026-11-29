// SPDX-License-Identifier: Apache-2.0
/**
 * Write-side collector: the model transcribes a record under a layout instruction.
 *
 * Raw text is ALWAYS stored; readers are applied offline by report.mts, so changing a reader or the
 * scorer never re-runs the model. That rule is what saved the read-side bench after three scorer
 * bugs: the measurement and the interpretation are separate artifacts.
 *
 * Run: npx tsx bench/model-write/collect.mts --base-url http://127.0.0.1:8082/v1 \
 *        --model MiniCPM5-1B-Q4_K_M --arms nobj,yaml,json --corpus plain,hazard \
 *        --out bench/model-write/out/writer-1b.jsonl
 *      --smoke prints the prompts and calls nothing.
 */
import { ARM_LABEL, buildTasks, promptFor, WRITER_ARMS, type WriterArm } from './writer-tasks.mts'
import { NO_THINK, SAMPLING, samplingFor, type SamplingBlock } from '../lib/sampling.mts'
import { chatClient, withServer, type ChatBody } from '../lib/llm.mts'
import { describeExisting, writeRows } from '../lib/jsonl.mts'
import { provenance } from '../lib/gguf-metadata.mts'
import { codeProvenance, collectGate, serialisable, type SerialisableProvenance } from '../../conformance/provenance.ts'
import { flag, hasFlag, knownFlags, listFlag, numFlag } from '../lib/cli.mts'

interface Cfg {
  baseUrl: string
  model: string
  tasks: number
  arms: WriterArm[]
  corpora: ('plain' | 'hazard')[]
  blocks: SamplingBlock[]
  repeat: number
  maxTokens: number
  /** 'off' = send enable_thinking=false; anything else leaves the model's own default in place */
  thinking: string
  out: string
  smoke: boolean
  /** optional checkpoint path: its GGUF facts get stamped into every row (provenance) */
  gguf?: string
}

const KNOWN = ['base-url', 'model', 'tasks', 'arms', 'corpus', 'blocks', 'repeat', 'max-tokens', 'thinking', 'out', 'smoke', 'gguf']

const cfg: Cfg = {
  baseUrl: flag('base-url', 'http://127.0.0.1:8082/v1'),
  model: flag('model', 'MiniCPM5-1B-Q4_K_M'),
  tasks: numFlag('tasks', 8),
  arms: listFlag('arms', WRITER_ARMS) as WriterArm[],
  corpora: listFlag('corpus', ['plain', 'hazard']) as ('plain' | 'hazard')[],
  blocks: listFlag('blocks', ['protocol']) as SamplingBlock[],
  repeat: numFlag('repeat', 1),
  maxTokens: numFlag('max-tokens', 900),
  thinking: flag('thinking', 'off'),
  out: flag('out', 'bench/model-write/out/writer.jsonl'),
  smoke: hasFlag('smoke'),
  gguf: flag('gguf', '') || undefined,
}
knownFlags(KNOWN)

for (const a of cfg.arms) {
  if (!WRITER_ARMS.includes(a)) throw new Error(`unknown arm: ${a} (known: ${WRITER_ARMS.join(', ')})`)
}
for (const b of cfg.blocks) {
  if (!(b in SAMPLING)) throw new Error(`unknown sampling block: ${b} (known: ${Object.keys(SAMPLING).join(', ')})`)
}
for (const c of cfg.corpora) {
  if (c !== 'plain' && c !== 'hazard') throw new Error(`unknown corpus: ${c} (known: plain, hazard)`)
}

/** The prompt text is generated code: which arm serialized the facts, and from which `src/`, is a
 *  paper variable. A run whose serialization is uncommitted cannot be cited, so it is not collected. */
const SCORER = ['bench/model-write', 'src']
let CODE: SerialisableProvenance | null = null

async function main() {
  const tasks = buildTasks(cfg.tasks, 'plain')
  const byCorpus: Record<string, typeof tasks> = { plain: tasks, hazard: buildTasks(cfg.tasks, 'hazard') }
  const client = chatClient(cfg.baseUrl)
  const prov = cfg.gguf ? provenance(cfg.gguf) : null
  const server = await client.serverProps()

  if (cfg.smoke) {
    for (const arm of cfg.arms) console.log(`\n--- prompt (${arm}, ${ARM_LABEL[arm]}) ---\n${promptFor(tasks[0], arm)}`)
    return
  }

  // after the smoke branch: printing a prompt creates nothing citable, collecting does
  if (collectGate({ scorer: SCORER, argv: process.argv.slice(2) })) process.exit(1)
  CODE = serialisable(codeProvenance({ scorer: SCORER }))

  const rows: unknown[] = []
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
              ...(cfg.thinking === 'off' ? NO_THINK : {}),
              max_tokens: cfg.maxTokens,
              ...samplingFor(block, rep),
            } satisfies ChatBody
            const s = Date.now()
            const r = await client.chat(body)
            rows.push({
              ts: new Date().toISOString(),
              task: t.id, entity: t.entity, arm, corpus, block, rep, model: cfg.model,
              gold: t.gold, input: t.input, raw: r.text, error: r.error ?? null,
              // Truncation has to be visible in the data: 64 rows with content="" and no error were
              // the symptom of not recording finish_reason.
              finish: r.finish ?? null, truncated: r.finish === 'length', reasoning_chars: r.reasoningChars ?? 0,
              thinking: cfg.thinking, prov: withServer(prov, server), code: CODE,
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
  const prior = describeExisting(cfg.out)
  if (prior) console.log(`replacing previous run: ${prior}`)
  writeRows(cfg.out, rows)
  console.log(`wrote ${cfg.out}`)
}

void main().catch(e => {
  console.error(e instanceof Error ? e.message : e)
  process.exit(1)
})
