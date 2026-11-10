// SPDX-License-Identifier: Apache-2.0
// Provenance recorder: prints the checkpoint facts a paper table has to pin (quantisation,
// context length, vocabulary, the author's declared sampling, the chat-template fingerprint).
// Run: npx tsx bench/model-read/gguf-provenance.mts <model.gguf> [...]
import { provenance } from '../lib/gguf-metadata.mts'

for (const f of process.argv.slice(2)) console.log(JSON.stringify(provenance(f), null, 1))
