// SPDX-License-Identifier: Apache-2.0
/**
 * Degenerate output: the third failure channel, and the one that looks like a bug in the prompt.
 *
 * A small model asked to transcribe can stop transcribing and start looping. It is not a parse
 * failure and not a wrong value: the reply never ends, so every field is lost at once. It is also
 * the channel a human can "fix" by changing one punctuation mark, which makes it the most
 * misleading failure to reason about - the model did not understand the new punctuation, the token
 * stream merely left an attractor.
 *
 * Detection has to be cheap and stated, not vibes: the longest run of a repeated token n-gram
 * (whitespace-split). A reply is degenerate when some 6-gram repeats at least 4 times. That
 * threshold is deliberately conservative - ordinary structured output repeats field names, never a
 * six-token window four times over, and the recorded corpus separates cleanly (repeats of 1-3 for
 * normal replies, 4-289 for looped ones).
 */
export const DEGENERATE_REPEATS = 4

/** how many times the most-repeated `n`-gram occurs in `text` (1 when there is no repeat) */
export function maxGramRepeat(text: string, n = 6): number {
  const toks = String(text ?? '').split(/\s+/).filter(Boolean)
  if (toks.length < n * DEGENERATE_REPEATS) return 1
  const seen = new Map<string, number>()
  let best = 1
  for (let i = 0; i + n <= toks.length; i++) {
    const g = toks.slice(i, i + n).join(' ')
    const c = (seen.get(g) ?? 0) + 1
    seen.set(g, c)
    if (c > best) best = c
  }
  return best
}

export function isDegenerate(text: string, min = DEGENERATE_REPEATS): boolean {
  return maxGramRepeat(text) >= min
}
