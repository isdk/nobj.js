// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { removeMarkdown } from '../src/markdown';
import { NObjParseNext } from '../src/nobj-parse';

/**
 * `emphasis` is a switch, and its default follows the profile (rulings D12 and D13): `full` - the
 * production profile - cleans markdown noise from values too;
 * `core-0.1` takes the text verbatim, because a minimal implementation does no markdown hygiene.
 * The rule is conservative either way: only a wrapper covering the whole line, or an emphasized
 * label opening the line, is removed. Mid-line emphasis is content in both profiles.
 */
describe('emphasis switch (ruling D12: noise in a key name, content in a value)', () => {
  it('full unwraps a line-covering wrapper or an emphasized label', () => {
    expect(removeMarkdown('**Note: Hello**')).toBe('Note: Hello');
    expect(removeMarkdown('**Note**: Hello world')).toBe('Note: Hello world');
    expect(removeMarkdown('**Bold Text**')).toBe('Bold Text');
  });

  it('never rewrites emphasis in the middle of a line', () => {
    expect(removeMarkdown('Answer: about **68 million** people')).toBe('Answer: about **68 million** people');
    expect(removeMarkdown('**bold** text')).toBe('**bold** text');
    expect(removeMarkdown('a * b + c * d')).toBe('a * b + c * d');
    expect(removeMarkdown('my_variable_name')).toBe('my_variable_name');
  });

  it('`emphasis: keep` takes the text verbatim, at any profile', async () => {
    const schema = { type: 'object', properties: { Answer: { type: 'string' } } };
    const text = 'Answer:\n**Note: Hello**';
    expect(await NObjParseNext(text, schema, { emphasis: 'keep' })).toEqual({ Answer: '**Note: Hello**' });
    expect(await NObjParseNext(text, schema)).toEqual({ Answer: 'Note: Hello' });
  });

  it('core-0.1 keeps value emphasis by default (parity with an implementation that has no markdown layer)', async () => {
    const schema = { type: 'object', properties: { Answer: { type: 'string' } } };
    expect(await NObjParseNext('Answer: **Note: Hello**', schema, { profile: 'core-0.1' }))
      .toEqual({ Answer: '**Note: Hello**' });
  });

  it('a field label needs no switch: the key matcher tolerates the markers itself', async () => {
    const schema = { type: 'object', properties: { Note: { type: 'string' } } };
    expect(await NObjParseNext('**Note**: Hello', schema, { emphasis: 'keep' })).toEqual({ Note: 'Hello' });
    expect(await NObjParseNext('**Note:** Hello', schema, { emphasis: 'keep' })).toEqual({ Note: 'Hello' });
    expect(await NObjParseNext('**Note**: Hello', schema, { emphasis: 'keep', profile: 'core-0.1' }))
      .toEqual({ Note: 'Hello' });
  });
});
