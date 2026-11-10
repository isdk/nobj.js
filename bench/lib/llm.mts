// SPDX-License-Identifier: Apache-2.0
/**
 * The one OpenAI-compatible client the bench uses. Kept small on purpose: a paper number has to be
 * reproducible against a plain llama.cpp / vLLM endpoint, so nothing here depends on a vendor SDK.
 *
 * Failures are returned, never thrown: one bad completion must not lose a run of several hundred,
 * and the error string is stored in the row so a bad arm is visible in the data
 * (ISSUES I-17: a runner that fails silently is worse than one that fails loudly).
 */

export interface ChatReply {
  text: string
  error?: string
  /** `stop` | `length` | ... ; `length` means the reply was cut off, which is a data condition */
  finish?: string | null
  /** characters of `reasoning_content` the server returned (0 for non-reasoning models) */
  reasoningChars?: number
}

export interface ChatBody {
  model: string
  messages: { role: string; content: string }[]
  max_tokens: number
  [k: string]: unknown
}

export interface ChatClient {
  chat(body: ChatBody): Promise<ChatReply>
  listModels(): Promise<string[]>
}

export function chatClient(baseUrl: string): ChatClient {
  const url = baseUrl.replace(/\/$/, '')
  const key = process.env.BENCH_API_KEY ?? process.env.LLM_API_KEY
  const headers = { 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}) }

  return {
    async chat(body) {
      let res: Response
      try {
        res = await fetch(`${url}/chat/completions`, { method: 'POST', headers, body: JSON.stringify(body) })
      } catch (e: any) {
        return { text: '', error: `transport: ${e?.message ?? e}` }
      }
      if (!res.ok) return { text: '', error: `HTTP ${res.status}: ${(await res.text()).slice(0, 300)}` }
      const j: any = await res.json()
      const ch = j?.choices?.[0] ?? {}
      return {
        text: ch?.message?.content ?? '',
        finish: ch?.finish_reason ?? null,
        reasoningChars: (ch?.message?.reasoning_content ?? '').length,
      }
    },
    async listModels() {
      const r = await fetch(`${url}/models`)
      if (!r.ok) throw new Error(`${url}/models -> HTTP ${r.status}`)
      const j: any = await r.json()
      return (j.data ?? []).map((m: any) => m.id)
    },
  }
}