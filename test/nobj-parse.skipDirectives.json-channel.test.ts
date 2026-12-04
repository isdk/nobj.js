// SPDX-License-Identifier: Apache-2.0
/**
 * skipDirectives across the JSON and fenced-YAML channels (ISSUES I-26).
 *
 * The contract-internal rule ("never parsed, never rendered", options.ts) is enforced by the
 * shared value layer. The pseudo-JSON, fenced-JSON and fenced-YAML channels used to hand back
 * the library result directly, and neither library has any idea what `$source` means - so the
 * same schema and the same content read differently by channel. These tests pin every channel
 * to the line channel's answer.
 */
import { describe, it, expect } from 'vitest';
import { NObjParseNext } from '../src/nobj-parse';

/** Read one content through each channel: bare JSON text, fenced JSON, and the line parser. */
async function allChannels(text: string, schema: any, options = {}) {
  return {
    pseudoJson: await NObjParseNext(`{"Country":"FR","Trace":"prompt-derived"}`, schema, options),
    fencedJson: await NObjParseNext('```json\n{"Country":"FR","Trace":"prompt-derived"}\n```', schema, options),
    line: await NObjParseNext(text, schema, options),
  };
}

describe('skipDirectives on the pseudo-JSON, fenced-JSON and fenced-YAML channels', () => {

  it('drops a property whose schema carries the default $source directive (pseudo-JSON)', async () => {
    const schema = {
      type: 'object',
      properties: {
        Country: { type: 'string' },
        Trace: { type: 'string', $source: 'contract-internal' },
      },
    };
    const { pseudoJson } = await allChannels('Country: FR\nTrace: prompt-derived', schema);
    expect(pseudoJson).toEqual({ Country: 'FR' });
  });

  it('drops a property whose schema carries the default $source directive (fenced JSON)', async () => {
    const schema = {
      type: 'object',
      properties: {
        Country: { type: 'string' },
        Trace: { type: 'string', $source: 'contract-internal' },
      },
    };
    const { fencedJson } = await allChannels('Country: FR\nTrace: prompt-derived', schema);
    expect(fencedJson).toEqual({ Country: 'FR' });
  });

  it('honours custom skipDirectives on the JSON channels', async () => {
    const schema = {
      type: 'object',
      properties: {
        Country: { type: 'string' },
        Trace: { type: 'string', $hidden: true },
      },
    };
    const { pseudoJson, fencedJson, line } = await allChannels(
      'Country: FR\nTrace: prompt-derived', schema, { skipDirectives: ['$hidden'] });
    expect(pseudoJson).toEqual({ Country: 'FR' });
    expect(fencedJson).toEqual({ Country: 'FR' });
    expect(line).toEqual({ Country: 'FR' });
  });

  it('drops a property whose schema carries the default $source directive (fenced YAML)', async () => {
    const schema = {
      type: 'object',
      properties: {
        Country: { type: 'string' },
        Trace: { type: 'string', $source: 'contract-internal' },
      },
    };
    const yaml = await NObjParseNext('```yaml\nCountry: FR\nTrace: prompt-derived\n```', schema);
    expect(yaml).toEqual({ Country: 'FR' });
  });

  it('drops a skip-directive property inside a nested object', async () => {
    const schema = {
      type: 'object',
      properties: {
        Country: { type: 'string' },
        Stats: {
          type: 'object',
          properties: {
            Pop: { type: 'string' },
            Trace: { type: 'string', $source: true },
          },
        },
      },
    };
    const json = await NObjParseNext('{"Country":"FR","Stats":{"Pop":"12","Trace":"x"}}', schema);
    const line = await NObjParseNext('Country: FR\nStats:\n  Pop: 12\n  Trace: x', schema);
    expect(json).toEqual({ Country: 'FR', Stats: { Pop: '12' } });
    expect(json).toEqual(line);
  });

  it('drops a skip-directive property inside array items', async () => {
    const schema = {
      type: 'object',
      properties: {
        People: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              Name: { type: 'string' },
              Trace: { type: 'string', $source: true },
            },
          },
        },
      },
    };
    const json = await NObjParseNext('{"People":[{"Name":"Ada","Trace":"x"},{"Name":"Noah"}]}', schema);
    expect(json).toEqual({ People: [{ Name: 'Ada' }, { Name: 'Noah' }] });
  });

  it('every channel returns the same value for the same content', async () => {
    const schema = {
      type: 'object',
      properties: {
        Country: { type: 'string' },
        Trace: { type: 'string', $source: true },
      },
    };
    const channels = await allChannels('Country: FR\nTrace: prompt-derived', schema);
    expect(channels.pseudoJson).toEqual(channels.line);
    expect(channels.fencedJson).toEqual(channels.line);
  });

  // Guards: the value layer must not start inventing or eating anything else on these channels.
  it('keeps properties whose schema carries no directive', async () => {
    const schema = {
      type: 'object',
      properties: {
        Country: { type: 'string' },
        Year: { type: 'integer' },
      },
    };
    const direct = await NObjParseNext('{"Country":"FR","Year":2026}', schema);
    expect(direct).toEqual({ Country: 'FR', Year: 2026 });
    const fenced = await NObjParseNext('```json\n{"Country":"FR","Year":2026}\n```', schema);
    expect(fenced).toEqual({ Country: 'FR', Year: 2026 });
  });

  it('does not invent keys the JSON text did not mention (reader never fills)', async () => {
    const schema = {
      type: 'object',
      properties: {
        Country: { type: 'string' },
        Capital: { type: 'string' },
      },
    };
    const direct = await NObjParseNext('{"Country":"FR"}', schema, { emptyValue: 'byType' });
    expect(direct).toEqual({ Country: 'FR' });
    const fenced = await NObjParseNext('```json\n{"Country":"FR"}\n```', schema, { emptyValue: 'byType' });
    expect(fenced).toEqual({ Country: 'FR' });
  });
});
