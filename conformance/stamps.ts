// SPDX-License-Identifier: Apache-2.0
/**
 * Stamping the implementation under test.
 *
 * The suite (`@isdk/nobj-conformance`) fingerprints the corpus and nothing else: it must not know
 * where the reference implementation lives, and this package must not depend on it in the direction
 * of "the suite knows my source tree". So the corpus fingerprint comes from the suite, and the
 * source/dependency fingerprints are produced here, next to the source they describe.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { corpusSha, fingerprint, hashedFiles } from '@isdk/nobj-conformance'

// `__dirname` and not `import.meta.dirname`: `@isdk/nobj` has no `type: module`, so tsx loads these
// files as CommonJS, where `import.meta.dirname` is undefined. The suite package's CJS build has the
// same constraint (that is why it ships a CJS entry at all).
const HERE = typeof __dirname !== 'undefined' ? __dirname : import.meta.dirname!

export const PKG = join(HERE, '..')

/** Fingerprint of `src/` — what the reference implementation actually was when the run happened. */
export function srcSha(root = join(PKG, 'src')): string {
  return fingerprint(hashedFiles(root))
}

/**
 * Resolved versions of the runtime dependencies. Not decoration: I-22 is a fix in
 * `@isdk/json-repair` that overturned a measurement, so a number without the dependency version
 * next to it is a number that can silently change meaning.
 */
export function implDeps(root = PKG): Record<string, string> {
  const deps: Record<string, string> = {}
  try {
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf-8'))
    for (const name of Object.keys({ ...(pkg.dependencies ?? {}) })) {
      try {
        deps[name] = JSON.parse(readFileSync(join(root, 'node_modules', name, 'package.json'), 'utf-8')).version
      } catch {
        deps[name] = 'unknown'
      }
    }
  } catch {
    /* no package.json: nothing to stamp */
  }
  return deps
}

export function currentStamps(): { corpus: string; src: string } {
  return { corpus: corpusSha(), src: srcSha() }
}
