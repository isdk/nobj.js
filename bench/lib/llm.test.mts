// SPDX-License-Identifier: Apache-2.0
/**
 * The client stamp, offline. Every paper number was produced against a serving process, and a run
 * that does not record which one (context size alone moves accuracy) is only citable by file name.
 * So the stamp has to be collected automatically, tolerate a server that does not answer `/props`,
 * and record what it could not read rather than filling it in.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { chatClient, withServer } from './llm.mts'

const realFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = realFetch
})

function stub(routes: Record<string, unknown | Error>): string[] {
  const seen: string[] = []
  globalThis.fetch = (async (url: any) => {
    const u = String(url)
    seen.push(u)
    const hit = Object.entries(routes).find(([k]) => u.endsWith(k))
    if (!hit)
      return {
        ok: false,
        status: 404,
        async text() {
          return 'no route'
        },
        async json() {
          throw new Error('no json')
        },
      } as any
    const v = hit[1]
    if (v instanceof Error) throw v
    return {
      ok: true,
      status: 200,
      async json() {
        return v
      },
      async text() {
        return JSON.stringify(v)
      },
    } as any
  }) as any
  return seen
}

describe('the bench client records what the server is', () => {
  it('reads /props off the server root, not off the OpenAI prefix', async () => {
    const seen = stub({
      '/props': { model_alias: 'MiniCPM5-1B-Q4_K_M', n_ctx: 4096, n_parallel: 1 },
      '/models': { data: [{ id: 'minicpm' }] },
    })
    const s = await chatClient('http://127.0.0.1:8099/v1').serverProps()
    expect(seen).toContain('http://127.0.0.1:8099/props')
    expect(s.url).toBe('http://127.0.0.1:8099/v1')
    expect(s.n_ctx).toBe(4096)
    expect(s.model_alias).toBe('MiniCPM5-1B-Q4_K_M')
    expect(s.models).toEqual(['minicpm'])
    expect(s.missing).toBeUndefined()
  })

  it('records what it could not read instead of inventing it', async () => {
    stub({})
    const s = await chatClient('http://127.0.0.1:1/v1').serverProps()
    expect(s.n_ctx).toBeUndefined()
    expect(s.models).toBeUndefined()
    expect(s.missing!.length).toBeGreaterThan(0)
  })

  it('a server that refuses /props still yields a usable stamp', async () => {
    stub({ '/props': new Error('ECONNREFUSED'), '/models': { data: [{ id: 'x' }] } })
    const s = await chatClient('http://h/v1').serverProps()
    expect(s.models).toEqual(['x'])
    expect(s.missing!.join(' ')).toContain('ECONNREFUSED')
  })

  it('withServer merges without fabricating provenance fields', () => {
    expect(withServer(null, { url: 'u' })).toEqual({ server: { url: 'u' } })
    expect(withServer({ commit: 'abc' }, { url: 'u' })).toEqual({ commit: 'abc', server: { url: 'u' } })
  })
})
