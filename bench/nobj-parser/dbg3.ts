import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const load = createRequire(process.cwd() + '/noop.js')('js-yaml').load
async function main() {
  const text = readFileSync('/tmp/one.txt', 'utf8')
  const lines = text.split('\n')
  for (let n = 1; n <= lines.length; n++) {
    try { const v: any = load(lines.slice(0, n).join('\n')); if (n === lines.length) console.log('all lines OK ->', JSON.stringify(v).slice(0, 120)) }
    catch (e: any) { console.log(`first failing prefix at line ${n}: ${String(e.message).split('\n')[0]}`); console.log(`  line ${n}: ${JSON.stringify(lines[n - 1])}`); break }
  }
}
void main()
