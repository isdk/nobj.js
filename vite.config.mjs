import { defineConfig } from 'vite'

export default defineConfig({
  test: {
    // the conformance corpus is executed as ordinary tests, so the reference
    // implementation is verified by the same command that verifies unit tests
    include: ['src/**/*.test.ts', 'test/**/*.test.ts', 'conformance/**/*.test.ts'],
    globals: true,
    testTimeout: 30000,
  },
})
