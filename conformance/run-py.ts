// SPDX-License-Identifier: Apache-2.0
/**
 * The only place that knows how to invoke the second (Python) implementation.
 *
 * `pyEnvelope()` executes the runner instead of reading `results-nobj-py.json`: a committed
 * envelope is a screenshot of one run, and it silently keeps passing while the implementation
 * underneath it rots (I-31). `--stdout` exists so the envelope never has to touch the disk
 * on the way into a test.
 */
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import type { Run } from './report'

const PY_DIR = join(import.meta.dirname!, 'py')

function python(args: string[]): string {
  return execFileSync('python3', args, { cwd: PY_DIR, encoding: 'utf-8', maxBuffer: 64 * 1024 * 1024 })
}

/** Evaluate an expression inside the paper implementation's module namespace. */
export function pyEval(expression: string): string {
  return python(['-c', `import nobj_core as m; print(eval(${JSON.stringify(expression)}, vars(m)))`]).trim()
}

/** Run the paper implementation now and return the envelope it just produced. */
export function pyEnvelope(): Run {
  return JSON.parse(python(['nobj_core.py', '--stdout'])) as Run
}

/** The human-facing summary line the runner prints. */
export function pySummary(): string {
  return python(['nobj_core.py']).trim()
}
