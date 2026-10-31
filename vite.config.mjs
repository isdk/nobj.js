import { defineConfig } from 'vite'
import tsconfigPaths from 'vite-tsconfig-paths'

export default defineConfig({
  plugins: [tsconfigPaths({ projects: ['./tsconfig.spec.json'] })],
  test: {
    // the conformance corpus is executed as ordinary tests, so the reference
    // implementation is verified by the same command that verifies unit tests
    include: ['src/**/*.test.ts', 'test/**/*.test.ts', 'conformance/**/*.test.ts'],
    globals: true,
    testTimeout: 30000,
  },
})
