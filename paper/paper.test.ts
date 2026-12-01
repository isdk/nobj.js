// SPDX-License-Identifier: Apache-2.0
/**
 * The manuscript gate.
 *
 * A paper that survives review has to be re-runnable by someone who does not trust its tables. Three
 * properties are enforced here rather than promised in a footnote:
 *
 * 1. every table in `paper/tables/` is what the generator derives from the recorded runs — a table
 *    edited by hand drifts, and drift fails the suite;
 * 2. the manuscript embeds those generated tables verbatim between markers (whitespace and table
 *    alignment are ignored, content is not);
 * 3. the prose contains no result number that no generated table contains — the cheap way for a
 *    manuscript to acquire an unsourced number is for someone to type one into a sentence.
 */
import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buildFigures, buildTables, renderTable } from './gen-tables.mts'

/** compare content, not formatting: the markdown-table-layout plugin pads table pipes and separator rows */
const norm = (s: string): string =>
  s
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').replace(/\s*\|\s*/g, '|').trim())
    .filter(Boolean)
    .join('\n')

const block = (md: string, name: string): string | null => {
  const m = md.match(new RegExp(`<!-- BEGIN TABLE ${name} -->\\n([\\s\\S]*?)<!-- END TABLE ${name} -->`))
  return m ? m[1]! : null
}

const blockPattern = /<!-- BEGIN TABLE [a-z0-9-]+ -->\n[\s\S]*?<!-- END TABLE [a-z0-9-]+ -->/g

// regenerating every table reads every recorded run, so these get a longer budget than unit tests
describe('paper tables are derived, not typed', { timeout: 180_000 }, () => {
  it('regenerating from recorded runs reproduces every committed table', async () => {
    const tables = await buildTables()
    expect(tables.length).toBeGreaterThanOrEqual(12)
    for (const t of tables) {
      const disk = readFileSync(`paper/tables/${t.name}.md`, 'utf8')
      expect(
        norm(disk),
        `paper/tables/${t.name}.md drifted from its sources — run \`npx tsx paper/gen-tables.mts\``
      ).toBe(norm(renderTable(t)))
    }
  })

  it('the manuscript embeds each generated table, and only generated tables', async () => {
    const tables = await buildTables()
    const md = readFileSync('paper/paper.md', 'utf8')
    for (const t of tables) {
      const b = block(md, t.name)
      expect(b, `paper/paper.md has no \`<!-- BEGIN TABLE ${t.name} -->\` block`).not.toBeNull()
      expect(norm(b!), `the ${t.name} block in paper/paper.md differs from paper/tables/${t.name}.md`).toBe(
        norm(renderTable(t))
      )
    }
    const unknown = [...md.matchAll(/<!-- BEGIN TABLE ([a-z0-9-]+) -->/g)]
      .map((m) => m[1]!)
      .filter((n) => !tables.some((t) => t.name === n))
    expect(unknown, 'paper/paper.md cites tables the generator does not produce').toEqual([])
  })

  it('a generated caption is never glued to the grid under it', async () => {
    const tables = await buildTables()
    // a GFM table cannot interrupt a paragraph, and prettier repairs the omission in the manuscript but
    // never in the generator's own output: the two then disagree forever, which is what the drift
    // check below exists to catch
    for (const t of tables) {
      const lines = renderTable(t).split('\n')
      lines.forEach((line, i) => {
        if (!/^\*\*[^*\n]+\*\*$/.test(line)) return
        expect(lines[i + 1] ?? '', `${t.name}: the caption "${line}" needs a blank line under it`).toBe('')
      })
    }
  })

  it('every generated table block carries one column count', async () => {
    const tables = await buildTables()
    // `mdTable` escapes pipes in body cells but not in headers, so a header cell that contains a pipe
    // (`acc|ans`) silently widens the header row and the block renders as a broken table in HTML/PDF.
    const cells = (line: string): string[] =>
      line
        .trim()
        .split(/(?<!\\)\|/)
        .slice(1, -1)
    for (const t of tables) {
      const blocks: string[][] = []
      let block: string[] = []
      for (const line of renderTable(t).split('\n')) {
        if (line.trim().startsWith('|') && line.trim().endsWith('|')) {
          if (!block.length) blocks.push((block = []))
          block.push(line)
        } else if (block.length) block = []
      }
      blocks.forEach((b, i) => {
        const widths = new Set(b.map((l) => cells(l).length))
        expect(
          widths.size,
          `${t.name}: table block ${i + 1} has column counts ${[...widths].join(', ')} — a header cell needs escaping`
        ).toBe(1)
      })
    }
  })

  it("the outline of the manuscript is the section outline, not the generator's", () => {
    const md = readFileSync('paper/paper.md', 'utf8')
    // a heading is a place in the argument; a table caption is not. The generator used to emit `## title`
    // inside §5.x, so §5.7 read as if it contained an unnumbered section and the contents page lied.
    const section = /^(# \S|## (Abstract|\d+ |Appendix )|### (\d+\.\d+ |References)\S?)/
    const stray = md
      .replace(blockPattern, '')
      .split('\n')
      .filter((l) => /^#{1,6} \S/.test(l))
      .filter((l) => !section.test(l))
    expect(stray, 'a heading in the manuscript is not a numbered section').toEqual([])
  })

  it('a generated table adds no heading to the manuscript', async () => {
    const tables = await buildTables()
    const heads = tables
      .map((t) => renderTable(t))
      .join('\n')
      .split('\n')
      .filter((l) => /^#{1,6} \S/.test(l))
    expect(
      heads,
      "a generated table brings a heading into the middle of a section and renumbers the reader's place"
    ).toEqual([])
  })

  it('no percentage or percentage-point figure in the prose is absent from the tables', async () => {
    const tables = await buildTables()
    const md = readFileSync('paper/paper.md', 'utf8')
    const tableText = tables.map(renderTable).join('\n')
    const prose = md.replace(blockPattern, ' ')
    const cited = [...prose.matchAll(/(\d+(?:\.\d+)?)\s*(?:%|pp\b)/g)].map((m) => m[1]!)
    const unsourced = cited.filter(
      (n) => !new RegExp(`(?<![\\d.])${n.replace('.', '\\.')}(?![\\d])`).test(tableText)
    )
    expect(
      unsourced,
      `result numbers typed into prose with no table behind them: ${[...new Set(unsourced)].join(', ')}`
    ).toEqual([])
  })

  it('figures are drawn from the same recomputed numbers, and the manuscript points at them', async () => {
    const figs = buildFigures()
    expect(figs.length).toBeGreaterThanOrEqual(2)
    const md = readFileSync('paper/paper.md', 'utf8')
    for (const f of figs) {
      expect(f.svg.startsWith('<svg '), `${f.name} is not an SVG`).toBe(true)
      expect(f.svg.trim().endsWith('</svg>'), `${f.name} is truncated`).toBe(true)
      expect(f.svg.includes('<text'), `${f.name} has no labels — a chart without numbers is decoration`).toBe(
        true
      )
      const disk = `paper/figures/${f.name}.svg`
      expect(existsSync(disk), `${disk} is missing — run \`npx tsx paper/gen-tables.mts\``).toBe(true)
      expect(readFileSync(disk, 'utf8').trim(), `${disk} drifted from the generator`).toBe(f.svg)
      expect(md, `paper/paper.md never references figures/${f.name}.svg`).toContain(`figures/${f.name}.svg`)
    }
  })

  it('the manuscript keeps the statements that bound its claims', async () => {
    const md = readFileSync('paper/paper.md', 'utf8')
    for (const must of [
      'does not claim',
      'constrained decoding',
      'byte-identical to plain YAML',
      'not adopted',
      'one corpus family',
      'no LLM judge',
      'retired',
      'not a decoder benchmark',
      'tolerant parsing beats constrained decoding',
      'probes, not judged',
      'not adjudicated',
      'i-38',
    ]) {
      expect(md.toLowerCase(), `paper/paper.md lost the bounding statement "${must}"`).toContain(
        must.toLowerCase()
      )
    }
  })
})
