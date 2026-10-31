// SPDX-License-Identifier: Apache-2.0
/**
 * @isdk/nobj — schema-guided parsing of natural-language text into objects.
 *
 * PLACEHOLDER (step S1 of `packages/ai-tool-agent/nobj-extract-plan.cn.md`).
 * Step S2 moves the current implementation in:
 *   packages/ai-tool-agent/src/libs/ai-script/nobj-parse.next.ts  (892 lines, newest copy)
 * and its tests, then this package becomes the only implementation;
 * ai-tool-agent re-exports from here.
 */

export const PROFILE_CORE = 'core-0.1'
export const PROFILE_FULL = 'full'

export async function NObjParseNext(_text: string, _schema: any, _options?: any): Promise<any> {
  throw new Error('@isdk/nobj: implementation not extracted yet — see nobj-extract-plan.cn.md step S2')
}
