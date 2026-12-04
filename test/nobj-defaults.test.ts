// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { resolveOptions } from '../src/options';
import { NObjParseNext } from '../src/nobj-parse';
import { stringifyNObj } from '../src/nobj-stringify';

/**
 * The default option set IS the production configuration, so it is pinned here as one object
 * instead of being re-derived at every layer. `NObjParseNext(text, schema)` with no options must
 * behave exactly as this table says; `core-0.1` is always opt-in.
 */
describe('production defaults', () => {
  it('one resolution fills every switch', () => {
    expect(resolveOptions()).toEqual({
      profile: 'full',
      isCore: false,
      emptyValue: 'drop',
      skipDirectives: ['$source'],
      fillMissing: false,
      keyNameForms: { case: true, separators: true, displayName: true },
      boundaries: 'any-field-line',
      fences: 'extract',
      emphasis: 'unwrap-lines',
      pseudoJson: 'repair',
      locate: true,
      markers: 'skip',
      // I-38: re-adopting a declared key written at another indent is a tolerance, and it waits for
      // the ablation to say whether it earns its keep. Off until then.
      correctKeyIndent: false,
    });
  });

  it('core-0.1 opts out of every model-output tolerance by default (ruling D13, option A)', () => {
    expect(resolveOptions({ profile: 'core-0.1' })).toEqual({
      profile: 'core-0.1',
      isCore: true,
      emptyValue: 'drop',
      skipDirectives: ['$source'],
      fillMissing: false,
      // ruling I-32: core buys exactly one spelling form - the name the Schema prints. Case and
      // the written word boundary stay byte-strict, which is what a minimal implementation can
      // reproduce without a normalization spec.
      keyNameForms: { case: false, separators: false, displayName: true },
      boundaries: 'any-field-line',
      fences: 'off',
      emphasis: 'keep',
      pseudoJson: 'off',
      locate: false,
      markers: 'keep',
      // core-0.1 has no such switch: its fixed behaviour is the one ruling D17 states.
      correctKeyIndent: false,
    });
  });

  it('resolving is idempotent, so resolving at the entry point cannot change downstream behaviour', () => {
    expect(resolveOptions(resolveOptions())).toEqual(resolveOptions());
    expect(resolveOptions(resolveOptions({ profile: 'core-0.1', fences: 'off' })))
      .toEqual(resolveOptions({ profile: 'core-0.1', fences: 'off' }));
  });

  it('profile defaults to full, and full is what the no-options call gets', async () => {
    const schema = { type: 'object', properties: { official_language: { type: 'string', name: 'Official language' } } };
    // display-name binding, fence tolerance, JSON tolerance, emphasis kept: all without options
    expect(await NObjParseNext('**Official language**: Italian', schema))
      .toEqual({ official_language: 'Italian' });
    expect(await NObjParseNext('```france\nofficial_language: Italian\n```', schema))
      .toEqual({ official_language: 'Italian' });
    expect(await NObjParseNext('{ "official_language": "Italian" }', schema))
      .toEqual({ official_language: 'Italian' });
    expect(await NObjParseNext('note: about **68 million** people', { type: 'object', properties: { note: { type: 'string' } } }))
      .toEqual({ note: 'about **68 million** people' });
  });

  it('core-0.1 is opt-in and narrows exactly the switches it claims to', async () => {
    const schema = { type: 'object', properties: { official_language: { type: 'string', name: 'Official language' } } };
    const core = { profile: 'core-0.1' as const };
    // the one form core buys is the declared display name, in both directions and byte for byte
    expect(await NObjParseNext('Official language: Italian', schema, core))
      .toEqual({ official_language: 'Italian' });
    expect(await NObjParseNext('official language: Italian', schema, core))
      .toEqual({ 'official language': 'Italian' });
    expect(stringifyNObj({ official_language: 'Italian' }, schema, core))
      .toBe('Official language: Italian');
    expect(stringifyNObj({ official_language: 'Italian' }, schema))
      .toBe('Official language: Italian');
    // the model-output tolerances are off in core: a fence and JSON-looking text are text
    expect(await NObjParseNext('```france\nofficial_language: Italian\n```', schema, core))
      .not.toEqual({ official_language: 'Italian' });
    expect(await NObjParseNext('{ "official_language": "Italian" }', schema, core)).toEqual({});
  });
});
