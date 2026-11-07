import { defineConfig } from 'tsup'

export default defineConfig({
  // 发包用 release 配置（只含 src，排除测试文件）；
  // 根目录 tsconfig.json 是编辑器 / 类型检查用的（含 test、conformance）。
  tsconfig: 'tsconfig.release.json',
  entry: ['src/index.ts'],
  format: ['cjs', 'esm'],
  shims: true,
  minify: 'terser',
  target: 'es2020',
})
