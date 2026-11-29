import antfu from '@antfu/eslint-config'
import tsdoc from 'eslint-plugin-tsdoc'

/**
 * ESLint 管 TS 的**正确性**；prettier 只管 md/json/yaml（见 package.json 里的 `format`）。
 *
 * 这份配置存在的理由：旧配置是 `FlatCompat.extends('prettier')`，里面**没有 TS parser**，
 * ESLint 9 默认只解析 `.js/.mjs/.cjs` —— 也就是说 `eslint .` 对 src、test 与 bench 下的
 * TS 文件一行都没检查，却是绿的。假绿的检查比没有检查更糟：它让人以为查过了。
 *
 * 与 mailbox 的 `eslint.config.mjs` 同一套取舍：antfu 的默认配置对这个仓库会报大量纯风格问题
 * （style/semi、style/indent、排序类插件 …），那些改动只会把真实修复淹没在 diff 里。
 * 所以关掉风格层与教条层，只留下指向真 bug 的规则。想恢复某一层，把对应的 `false` 改成 `true`。
 */
const config = await antfu({
  gitignore: true,
  ignores: [
    'web/**',
    'docs/**',
    'dist/**',
    '.cache/**',
  ],

  // 排版不属于 lint：本包的 TS 是 ~110 列、单引号、无分号的既有风格，
  // 开 stylistic 会先产生几千行纯排版 diff。
  stylistic: false,
  // 这些层对现有代码是噪音，不是 bug
  regexp: false,
  unicorn: false,
  test: false,
  imports: false,
  jsonc: false,
  yaml: false,
  toml: false,
  markdown: false,
}, {
  plugins: { tsdoc },
  rules: {
    'tsdoc/syntax': 'off', // 与旧配置一致：文档注释里有大量自定义标记（@param 段落、中文标记）

    // `while ((m = re.exec(s)))` 是本包解析器的惯用写法，读起来比 repeat/takeWhile 清楚
    'no-cond-assign': 'off',
    // 未使用的签名占位参数（reader 接口、诊断回调）是刻意的
    'unused-imports/no-unused-vars': 'off',
    // 测试里 top-level await 是正常写法
    'antfu/no-top-level-await': 'off',

    // 偏好类：不产生 bug，只产生 diff（报告类脚本里 `+` 拼接比嵌套模板字符串可读）
    'prefer-template': 'off',
    'ts/consistent-type-definitions': 'off',
    // 改成属性风格签名会污染公开 API（interfaces.ts 里用简写方法签名）
    'ts/method-signature-style': 'off',
  },
}, {
  // bench / conformance / test 是命令行工具：stdout 就是它们的产出。库代码（src）仍然不允许打印。
  files: ['bench/**/*.mts', 'paper/**/*.mts', 'conformance/**/*.ts', 'conformance/**/*.mts', 'test/**/*.ts'],
  rules: { 'no-console': 'off' },
})

// antfu 的部分组规则在 ESLint 9 下无法用 `perfectionist/*` 通配符关闭（通配符只在 global
// config 生效），这里按前缀批量关：它们要么排序/命名偏好（perfectionist/jsdoc），要么与本包无关
// （node/import）。e18e 是“性能/写法建议”（把正则提到模块作用域、用 .at(-1)、用 Array.from(map)），
// 在本包里尤其不准：大量正则是从 schema / x-sep 运行时拼出来的，提到模块作用域根本不可能。
const NOISE_GROUPS = ['perfectionist/', 'jsdoc/', 'node/', 'import/', 'e18e/']
for (const item of config) {
  if (!item.rules) { continue }
  for (const name of Object.keys(item.rules)) {
    if (NOISE_GROUPS.some((group) => name.startsWith(group))) {
      item.rules[name] = 'off'
    }
  }
}

export default config
