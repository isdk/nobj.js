import { defineConfig } from 'vite'

export default defineConfig({
  test: {
    // the library's own tests: unit tests in src/ and behaviour tests in test/. The conformance
    // corpus, the model measurements and the manuscript live in `@isdk/nobj-paper` and are judged
    // there, against this package as an installed dependency.
    include: ['src/**/*.test.ts', 'test/**/*.test.ts'],
    globals: true,
    testTimeout: 30000,
  },
})
