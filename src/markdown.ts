// SPDX-License-Identifier: Apache-2.0
/**
 * Markdown hygiene for text that is going to be parsed: code fences, `@`-protected lines,
 * leading/trailing blank lines, and (only if asked) emphasis.
 *
 * Emphasis is a switch (`MarkdownEmphasisMode`), and the default follows the profile:
 *   - `full` (production): `'unwrap-lines'` - markdown noise is removed from the text, values
 *     included. Conservative by construction: only a line whose whole content is wrapped, or a line
 *     opening with an emphasized label, is rewritten; emphasis in the middle of a line is content
 *     (`about **68 million** people` survives, `**Note**: value` and `**Note: value**` do not).
 *   - `core-0.1`: `'keep'` - a minimal implementation does no markdown hygiene, so text comes back
 *     byte-verbatim (this is what the independent Python core does).
 * Field labels are additionally tolerated with emphasis by the key matchers themselves
 * (`key-matching.ts`, `field-label.ts`), so `**key:** value` binds even when `emphasis: 'keep'`.
 */
import { type MarkdownEmphasisMode, type MarkdownFenceMode, type NObjOptions } from './options'

/** Options of {@link removeMarkdown}. Same vocabulary as `NObjOptions`. */
export interface MarkdownOptions {
  /** Whether ``` fence markers may be removed. Default `'extract'`. */
  fences?: MarkdownFenceMode
  /** What to do with `**bold**` / `_italic_` markers. Default `'unwrap-lines'`. */
  emphasis?: MarkdownEmphasisMode
}

/** The markdown-relevant part of the parser options. */
export function markdownOptionsOf(options: NObjOptions): MarkdownOptions {
  return { fences: options.fences, emphasis: options.emphasis }
}

/**
 * Cleans markdown noise around a value. Protects `@`-command lines, drops blank edges, keeps the
 * indentation of content lines, and (per `MarkdownOptions`) may drop ``` fence markers.
 */
export function removeMarkdown(text: string, options: MarkdownOptions = {}): string {
  const fences = options.fences ?? 'extract';
  const emphasis = options.emphasis ?? 'unwrap-lines';
  if (!text) return text;

  // 1. Split into lines to process each individually
  const lines = text.split(/\r?\n/);

  // 2. Process each line
  let isInCodeBlock = false;
  let lang: string | undefined;
  const processed = lines.map(line => {
    const trimmed = line.trim();

    // Skip standalone markdown code block markers. `fences: 'off'` keeps them as text, which is the
    // default on `core-0.1` (ISSUES I-21 ruling A): a minimal implementation need not recognize a
    // fence. The helper's own default is the production one, `'extract'`.
    if (fences === 'extract' && trimmed.startsWith('```')) {
      isInCodeBlock = !isInCodeBlock;
      if (isInCodeBlock) {
        lang = trimmed.slice(3);

        // 当代码块是文本或json时，就可以移除代码块标识
        if (!lang || lang === 'json') { line = null as any }
      } else {
        if (!lang || lang === 'json') { line = null as any }
        lang = undefined;
      }
    }
    // 只跳过代码块，不包括json和文本块
    if ((isInCodeBlock && lang && lang !== 'json') || !line) { return line }

    // Protect @ commands: if line starts with @ (ignoring indent), keep original line
    if (trimmed.startsWith('@')) {
      return line;
    }

    if (emphasis === 'keep') return line

    // 'unwrap-lines': remove an emphasis wrapper that covers the whole line, or that opens a
    // labeled prefix (`**Note**: value`). Anything else - mid-line emphasis, a lone bullet `*`,
    // an expression like `a * b` - is left alone.
    return line.replace(/^(\s*)([*_]{1,3})(.*?)\2\s*([:：])?(\s*)(.*)$/, (match, indent, marker, content, colon, postColonSpace, rest) => {
      if (colon || !rest.trim())
        match = `${indent}${content}${colon || ''}${postColonSpace}${rest}`;
      return match;
    })
  }).filter(l => l !== null) as string[];

  // 3. Remove only leading and trailing empty lines to keep indentation of content lines
  let start = 0;
  while (start < processed.length && !processed[start].trim()) start++;
  let end = processed.length - 1;
  while (end >= start && !processed[end].trim()) end--;

  return processed.slice(start, end + 1).join('\n');
}
