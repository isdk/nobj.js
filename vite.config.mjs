import { defineConfig } from 'vite'

export default defineConfig({
  test: {
    // the conformance corpus is executed as ordinary tests, so the reference
    // implementation is verified by the same command that verifies unit tests
    // bench unit tests run offline (fixtures over recorded output, never a model call); the GPU-facing
    // bench scripts are not tests and stay out of this list
    include: ['src/**/*.test.ts', 'test/**/*.test.ts', 'conformance/**/*.test.ts', 'conformance/**/*.test.mts',
      'bench/**/*.test.mts',
      // the manuscript gate: paper tables and paper/paper.md must agree with their sources
      'paper/**/*.test.ts'],
    globals: true,
    testTimeout: 30000,
  },
})
