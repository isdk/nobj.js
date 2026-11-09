// One-shot probe: how does the reasoning canary behave under this bench's prompt?
import { buildTasks, promptFor } from './tasks.ts'
async function main() {
  const t = buildTasks(1, 'plain')[0]
  const p = promptFor(t, 'json')
  const variants: [string, number, any][] = [
    ['\n/no_think', 900, {}],
    ['', 900, { chat_template_kwargs: { enable_thinking: false } }],
    ['', 900, { reasoning_effort: 'none' }],
    ['', 900, { thinking_budget: 0 }],
  ]
  for (const [extra, max, kw] of variants) {
    const r = await fetch('http://127.0.0.1:8082/v1/chat/completions', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'MiniCPM5-1B-Q4_K_M', messages: [{ role: 'user', content: p + extra }], temperature: 0, top_p: 1, seed: 42, max_tokens: max, ...kw }),
    })
    const j: any = await r.json()
    const ch = j?.choices?.[0] ?? {}
    console.log(`kw=${JSON.stringify(kw)} no_think=${extra ? 'yes' : 'no '} finish=${ch.finish_reason} content=${JSON.stringify((ch.message?.content ?? '').slice(0, 80))} reasoning=${(ch.message?.reasoning_content ?? '').length}`)
  }
}
void main()
