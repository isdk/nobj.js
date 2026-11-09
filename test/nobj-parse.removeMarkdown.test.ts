// SPDX-License-Identifier: Apache-2.0
import { describe, it, expect } from 'vitest';
import { removeMarkdown } from '../src/markdown';
import { NObjParseNext } from '../src/nobj-parse';

describe('removeMarkdown', () => {
  it('should protect lines starting with @', () => {
    const text = '@run_function_in_lang(code="function multiply(a, b) { return a * b; }")';
    expect(removeMarkdown(text)).toBe(text);
  });

  it('should protect multiple lines with @', () => {
    const text = `
@func1()
@func2(a_b=1)
    `.trim();
    expect(removeMarkdown(text)).toBe(text);
  });

  it('should unwrap bold entirely wrapping a line', () => {
    expect(removeMarkdown('**Bold Text**')).toBe('Bold Text');
    expect(removeMarkdown('__Italic Text__')).toBe('Italic Text');
  });

  it('should unwrap bold labeled prefix with following text', () => {
    expect(removeMarkdown('**Note**: Hello world')).toBe('Note: Hello world');
    expect(removeMarkdown('  **Note**: Hello world')).toBe('  Note: Hello world');
  });

  it('should unwrap bold after code block', () => {
    expect(removeMarkdown('```js\n...\n```\n**Note: Hello**')).toBe('```js\n...\n```\nNote: Hello');
  });

  it('should NOT unwrap if there is extra content after marker without colon', () => {
    // This avoids mangling expressions like a * b + c * d
    const expr = 'a * b + c * d';
    expect(removeMarkdown(expr)).toBe(expr);
  });

  it('should NOT mangle underscores in the middle of text if not wrapped', () => {
    const text = 'my_variable_name';
    expect(removeMarkdown(text)).toBe(text);
  });

  it('should handle a mix of protected and cleanable lines', () => {
    const text = `
**Important**:
@run_func(a_b)
Check this: **Value**
    `.trim();
    // **Important**: -> Important:
    // @run_func(a_b) -> @run_func(a_b) (protected)
    // Check this: **Value** -> Check this: **Value** (not wrapped or prefix)
    const expected = `
Important:
@run_func(a_b)
Check this: **Value**
    `.trim();
    expect(removeMarkdown(text)).toBe(expected);
  });

  it('should handle complex multi-line with indentation and code blocks', () => {
    const text = `
\`\`\`
  **Header**:
    @protected_cmd(arg_1)
    * **List Item**: content
    Normal line with _underscore_
\`\`\`
    `;
    const expected = [
      '  Header:',
      '    @protected_cmd(arg_1)',
      '    * **List Item**: content',
      '    Normal line with _underscore_',
    ].join('\n');
    // Note: The last line "Normal line with _underscore_" should NOT be unwrapped
    // because it's not a full-line wrap or a colon-prefix at the start of the line.
    expect(removeMarkdown(text)).toBe(expected);
  });
});

describe('NObjParseNext with Code and Markdown', () => {
  it('should preserve @ commands in parsed values', async () => {
    const text = `
    Command: @run_function_in_lang(code="function multiply(a, b) { return a * b; }", funcName="multiply", args=[320, 120], language="javascript")
    Note: **Please execute this**
    `;
    const schema = {
      type: 'object',
      properties: {
        Command: { type: 'string' },
        Note: { type: 'string' }
      }
    };

    const result = await NObjParseNext(text, schema);
    expect(result.Command).toBe('@run_function_in_lang(code="function multiply(a, b) { return a * b; }", funcName="multiply", args=[320, 120], language="javascript")');
    expect(result.Note).toBe('Please execute this');
  });
});
