// SPDX-License-Identifier: Apache-2.0
/**
 * Sampling policy. A protocol decision, not a model detail, so it lives in one place and both
 * collectors stamp the same numbers into every row.
 *
 *  - protocol  : greedy, identical for every tier. Primary condition; isolates format effects.
 *  - replicate : one fixed non-zero temperature, identical for every tier, k seeds. Used ONLY to
 *                measure the noise floor (within-cell SD) of each arm.
 *
 * A third block ("whatever the checkpoint recommends") cannot be used yet: the checkpoints in this
 * lab carry no `general.sampling.*` keys (see bench/lib/gguf-metadata.mts) and llama.cpp does not
 * apply them anyway, so it has to be passed explicitly and recorded.
 */
export type SamplingBlock = 'protocol' | 'replicate'

export const SAMPLING: Record<SamplingBlock, Record<string, number>> = {
  protocol: { temperature: 0, top_p: 1, seed: 42 },
  replicate: { temperature: 0.7, top_p: 0.8, seed: 1337 },
}

/** request params for one draw; replicates vary only by seed so they stay comparable */
export function samplingFor(block: SamplingBlock, rep: number): Record<string, number> {
  return block === 'replicate' ? { ...SAMPLING.replicate, seed: SAMPLING.replicate.seed + rep } : { ...SAMPLING.protocol }
}

/**
 * Reasoning canaries (MiniCPM5-1B) burn the whole budget on `reasoning_content` and answer nothing:
 * 64 rows with content="" and finish_reason=length, and no error. `/no_think` in the prompt does not
 * stop it; the template kwarg does. Applied identically to every model and recorded per row, so the
 * comparison is never model-specific.
 */
export const NO_THINK = { chat_template_kwargs: { enable_thinking: false, thinking: false }, reasoning_effort: 'none' } as const
