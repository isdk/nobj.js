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

/**
 * What the serving process is. A number collected against a server with a 2k context is not the same
 * measurement as one collected with 8k, and "we ran llama.cpp" is not a configuration. llama.cpp
 * serves `/props` outside the OpenAI prefix, so the root is derived rather than assumed.
 */
export interface ServerStamp {
  url: string
  model_alias?: string
  model_path?: string
  n_ctx?: number
  n_batch?: number
  n_parallel?: number
  projector_path?: string
  build?: string
  models?: string[]
  /** the stamp is best-effort: what could not be read is recorded as missing, not guessed */
  missing?: string[]
}

/** Merge the server stamp into a row's provenance. Nothing is invented: a field the server did not
 *  serve is simply absent, and `missing` records what could not be read. */
export function withServer(prov: unknown, server: ServerStamp): Record<string, unknown> {
  return { ...(prov && typeof prov === 'object' ? (prov as Record<string, unknown>) : {}), server }
}

export interface ChatClient {
  chat(body: ChatBody): Promise<ChatReply>
  listModels(): Promise<string[]>
  serverProps(): Promise<ServerStamp>
}

export function chatClient(baseUrl: string): ChatClient {
  const url = baseUrl.replace(/\/$/, '')
  const key = process.env.BENCH_API_KEY ?? process.env.LLM_API_KEY
  const headers = { 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}) }

  const listModels = async (): Promise<string[]> => {
    const r = await fetch(`${url}/models`)
    if (!r.ok) throw new Error(`${url}/models -> HTTP ${r.status}`)
    const j: any = await r.json()
    return (j.data ?? []).map((m: any) => m.id)
  }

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
    listModels,
    async serverProps() {
      const missing: string[] = []
      const stamp: ServerStamp = { url }
      // `/props` lives at the server root, not under /v1
      const root = url.replace(/\/v1$/, '')
      try {
        const r = await fetch(`${root}/props`)
        if (r.ok) {
          const p: any = await r.json()
          for (const k of ['model_alias', 'model_path', 'n_ctx', 'n_batch', 'n_parallel', 'projector_path'] as const)
            if (p[k] !== undefined) (stamp as any)[k] = p[k]
          if (p.build_info) stamp.build = String(p.build_info)
        } else missing.push(`/props HTTP ${r.status}`)
      } catch (e: any) {
        missing.push(`/props: ${e?.message ?? e}`)
      }
      try {
        stamp.models = (await listModels()).slice(0, 8)
      } catch (e: any) {
        missing.push(`/models: ${e?.message ?? e}`)
      }
      if (missing.length) stamp.missing = missing
      return stamp
    },
  }
}