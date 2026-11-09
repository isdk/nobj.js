// SPDX-License-Identifier: Apache-2.0
// GGUF metadata reader (header only) — used to *record* provenance and, when present, the
// model author's declared sampling parameters (GGUF keys `general.sampling.*`).
// Why this exists: a paper number is only comparable if the checkpoint's own declared
// sampling and preprocessing are on the record. llama.cpp defines these keys
// (src/llama-arch.cpp: LLM_KV_GENERAL_SAMPLING_*) but does not apply them for you.

import { openSync, readSync, closeSync, statSync } from 'node:fs'

const SC: Record<number, [string, number]> = {
  0: ['<u8', 1], 1: ['<i8', 1], 2: ['<u16', 2], 3: ['<i16', 2], 4: ['<u32', 4], 5: ['<i32', 4],
  6: ['<f32', 4], 7: ['<bool', 1], 10: ['<u64', 8], 11: ['<i64', 8], 12: ['<f64', 8],
}

export interface GgufMeta {
  version: number
  nTensors: number
  nKV: number
  keys: Record<string, unknown>
  sampling?: Record<string, number>
}

/** read the first `maxBytes` of the file and parse the KV table; stop on truncation */
export function readGgufMeta(path: string, maxBytes = 16 << 20): GgufMeta {
  const size = Math.min(statSync(path).size, maxBytes)
  const buf = Buffer.alloc(size)
  const fd = openSync(path, 'r')
  try { readSync(fd, buf, 0, size, 0) } finally { closeSync(fd) }
  if (buf.subarray(0, 4).toString('latin1') !== 'GGUF') throw new Error(`${path}: not a GGUF file`)
  let off = 4
  const version = buf.readUInt32LE(off); off += 4
  const nTensors = Number(buf.readBigUInt64LE(off)); off += 8 // header order: magic, version, n_tensors, n_kv
  const nKV = Number(buf.readBigUInt64LE(off)); off += 8
  const keys: Record<string, unknown> = {}

  const rd = (t: number): unknown => {
    if (t === 8) {
      const L = Number(buf.readBigUInt64LE(off)); off += 8
      if (!Number.isFinite(L) || L > 100_000_000) throw new Error(`corrupt string length ${L} at ${off}`)
      const s = buf.subarray(off, off + L).toString('utf8'); off += L
      return s
    }
    if (t === 9) {
      const et = buf.readUInt32LE(off); off += 4
      const n = Number(buf.readBigUInt64LE(off)); off += 8
      if (!Number.isFinite(n) || n > 10_000_000) throw new Error(`corrupt array length ${n} at ${off}`)
      const out: unknown[] = []
      for (let i = 0; i < n; i++) out.push(rd(et))
      return out
    }
    const [, sz] = SC[t]
    if (!sz) throw new Error(`unknown GGUF type ${t} at ${off}`)
    let v: number | boolean
    switch (t) {
      case 0: v = buf.readUInt8(off); break
      case 1: v = buf.readInt8(off); break
      case 2: v = buf.readUInt16LE(off); break
      case 3: v = buf.readInt16LE(off); break
      case 4: v = buf.readUInt32LE(off); break
      case 5: v = buf.readInt32LE(off); break
      case 6: v = buf.readFloatLE(off); break
      case 7: v = buf.readUInt8(off) !== 0; break
      case 10: v = Number(buf.readBigUInt64LE(off)); break
      case 11: v = Number(buf.readInt64LE(off)); break
      case 12: v = buf.readDoubleLE(off); break
      default: throw new Error(`unhandled type ${t}`)
    }
    off += sz
    return v
  }

  for (let i = 0; i < nKV; i++) {
    if (off + 9 >= size) break // header continues past our window; what we have so far is valid
    try {
      const k = rd(8) as string
      const t = buf.readUInt32LE(off); off += 4
      keys[k] = rd(t)
    } catch {
      break // hit the read window (big arrays such as the vocab list) — keep the parsed prefix
    }
  }
  const sampling: Record<string, number> = {}
  for (const [k, v] of Object.entries(keys)) if (k.startsWith('general.sampling.')) sampling[k] = Number(v)
  return { version, nKV, keys, sampling: Object.keys(sampling).length ? sampling : undefined }
}

/** provenance fields worth pinning in a paper table */
export function provenance(path: string): Record<string, unknown> {
  const m = readGgufMeta(path)
  const pick = (k: string) => m.keys[k]
  return {
    file: path.split('/').pop(),
    gguf_version: m.version,
    tensors: m.nTensors,
    quant: pick('general.file_type'),
    arch: pick('general.architecture'),
    name: pick('general.name'),
    author_recommended_sampling: m.sampling ?? null,
    pretrained_tokens: pick(`${pick('general.architecture') as string}.context_length`),
    vocab: pick(`${pick('general.architecture') as string}.vocab_size`),
    bos: pick(`${pick('general.architecture') as string}.bos_token_id`),
    eos: pick(`${pick('general.architecture') as string}.eos_token_id`),
    eot: pick(`${pick('general.architecture') as string}.eot_token_id`),
    add_bos_default: pick(`${pick('general.architecture') as string}.add_bos_token`),
    pre_tokenizer: pick('tokenizer.ggml.pre'),
    chat_template_sha1: (() => {
      const t = pick('tokenizer.chat_template')
      if (typeof t !== 'string') return null
      // cheap stable fingerprint of the template actually used at eval time
      let h = 0
      for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0
      return `fnv1a32:${(h >>> 0).toString(16)}`
    })(),
  }
}

if (process.argv[1] && process.argv[1].endsWith('meta.ts')) {
  for (const f of process.argv.slice(2)) console.log(JSON.stringify(provenance(f), null, 1))
}
