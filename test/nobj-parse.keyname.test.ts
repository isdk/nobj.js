// SPDX-License-Identifier: Apache-2.0
import { describe, it, expect } from 'vitest';
import { NObjParseNext } from '../src/nobj-parse';
import { KEY_SEPARATOR_CLASS } from '../src/field-label'
import { normalizeKeyName, keyPatternsOf } from '../src/key-matching';

/**
 * Owner ruling (2026-11-08): the parser must not presuppose how a model writes a field name.
 * `official_language` is canonical; `Official language` is what a model tends to emit;
 * `officialLanguage` / `OFFICIAL-LANGUAGE` / `Official  language` are the same field too.
 * Both the declared key and its display `name` are accepted.
 */
describe('key-name normalization (full profile)', () => {
  const schema = {
    type: 'object',
    properties: {
      official_language: { type: 'string', name: 'Official language' },
      capital: { type: 'string' },
    },
  };

  for (const [form, label] of [
    ['official_language: Italian', 'canonical snake'],
    ['Official language: Italian', 'display name'],
    ['official language: Italian', 'display name, lower case'],
    ['Official  language: Italian', 'display name, double space'],
    ['official\tlanguage: Italian', 'tab between tokens'],
    ['OfficialLanguage: Italian', 'camel case'],
    ['OFFICIAL-LANGUAGE: Italian', 'upper case + hyphen'],
    ['Official_Language: Italian', 'Title_Case underscore'],
  ] as const) {
    it(`reads ${label} as official_language`, async () => {
      const r: any = await NObjParseNext(`${form}\ncapital: Berlin`, schema);
      expect(r.official_language).toBe('Italian');
      expect(r.capital).toBe('Berlin');
    });
  }

  it('camel case output matches a canonical snake key with no declared name', async () => {
    const r: any = await NObjParseNext('callingCode: +49\nCalling code: +49\nCALLING-CODE: +49', {
      type: 'object',
      properties: { calling_code: { type: 'string' } },
    });
    expect(r.calling_code).toBe('+49');
  });

  it('an abbreviated display form needs a declared name; normalization does not expand abbreviations', async () => {
    // Population In Millions vs canonical population_m: matching these would be abbreviation
    // guessing, which is a different (unspecified) capability. Normalization only folds
    // case/separator/camelCase, it does not expand `m` into `in millions`.
    const withoutName: any = await NObjParseNext('Population In Millions: 12', {
      type: 'object',
      properties: { population_m: { type: 'string' } },
    });
    expect(withoutName.population_m).toBeUndefined();
    const withName: any = await NObjParseNext('Population In Millions: 12', {
      type: 'object',
      properties: { population_m: { type: 'string', name: 'Population in millions' } },
    });
    expect(withName.population_m).toBe('12');
  });

  it('does not let a shorter key steal a longer one', async () => {
    // `population` must not match `population_m:` (the colon has to follow the key immediately)
    const r: any = await NObjParseNext('population_m: 12', {
      type: 'object',
      properties: { population: { type: 'string' }, population_m: { type: 'string' } },
    });
    expect(r.population).toBeUndefined();
    expect(r.population_m).toBe('12');
  });

  it('a canonical key line no longer gets absorbed into the previous value', async () => {
    // Regression guard for the write-side failure mode: the model mixed display and canonical keys.
    const r: any = await NObjParseNext('capital: Berlin\nofficial_language: Italian', schema);
    expect(r).toEqual({ capital: 'Berlin', official_language: 'Italian' });
  });

  it('CJK display names still work and are unaffected by the latin normalization', async () => {
    const r: any = await NObjParseNext('首都： 柏林\n官方语言: 意大利语', {
      type: 'object',
      properties: { capital: { type: 'string', name: '首都' }, official_language: { type: 'string', name: '官方语言' } },
    });
    expect(r.capital).toBe('柏林');
    expect(r.official_language).toBe('意大利语');
  });
});

describe('key-name helpers', () => {
  it('normalizeKeyName folds case, camelCase, separators and emphasis', () => {
    for (const v of ['official_language', 'Official language', 'officialLanguage', 'OFFICIAL-LANGUAGE', 'Official  language', 'official\tlanguage', '**Official language**']) {
      expect(normalizeKeyName(v)).toBe('official language');
    }
  });

  it('keyPatternsOf yields one pattern per label, canonical first', () => {
    // The separator between words is the declared constant, not a second list that can drift.
    expect(keyPatternsOf('official_language', 'Official language')).toEqual([`official${KEY_SEPARATOR_CLASS}*language`])
    expect(keyPatternsOf('area_km2')).toEqual([`area${KEY_SEPARATOR_CLASS}*km2`])
    // regex metacharacters in a key stay escaped
    expect(keyPatternsOf('$source')).toEqual(['\\$source']);
    // no `separators` form: the label is matched literally, its own boundary included
    expect(keyPatternsOf('official_language', undefined, { case: false, separators: false, displayName: false }))
      .toEqual(['official_language']);
  });
});
