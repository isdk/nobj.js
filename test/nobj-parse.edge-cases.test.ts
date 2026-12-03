// SPDX-License-Identifier: Apache-2.0
import { describe, it, expect } from 'vitest';
import { NObjParseNext } from '../src/nobj-parse';

describe('NObjParseNext (Edge Cases & Advanced Scenarios)', () => {

  it('should handle deeply nested arrays (Array of Array of Strings)', async () => {
    const text = `
    Matrix:
      - - a1
        - a2
      - - b1
        - b2
    `;
    const schema = {
      type: 'object',
      properties: {
        Matrix: {
          type: 'array',
          items: {
            type: 'array',
            items: { type: 'string' }
          }
        }
      }
    };
    const result = await NObjParseNext(text, schema);
    expect(result.Matrix).toEqual([
      ['a1', 'a2'],
      ['b1', 'b2']
    ]);
  });

  it('should parse implicit lists with missing optional keys', async () => {
    const text = `
    ID: 1
    Value: Alpha

    ID: 2

    ID: 3
    Value: Gamma
    `;
    const schema = {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          ID: { type: 'integer' },
          Value: { type: 'string' }
        }
      }
    };
    const result = await NObjParseNext(text, schema);
    expect(result).toHaveLength(3);
    expect(result[0]).toEqual({ ID: 1, Value: 'Alpha' });
    expect(result[1]).toEqual({ ID: 2 });
    expect(result[2]).toEqual({ ID: 3, Value: 'Gamma' });
  });

  it('should correctly convert various boolean and number formats', async () => {
    const text = `
    Active: Yes
    Visible: false
    Verified: Y
    Count: 42
    Price: 19.99
    InvalidNum: NotANumber
    `;
    const schema = {
      type: 'object',
      properties: {
        Active: { type: 'boolean' },
        Visible: { type: 'boolean' },
        Verified: { type: 'boolean' },
        Count: { type: 'integer' },
        Price: { type: 'number' },
        InvalidNum: { type: 'number' }
      }
    };
    const result = await NObjParseNext(text, schema);
    expect(result).toEqual({
      Active: true,
      Visible: false,
      Verified: true,
      Count: 42,
      Price: 19.99,
      InvalidNum: 'NotANumber' // Fallback to string if NaN
    });
  });

  it('a colon-terminated prose line is a field line, so the list under it is its value (D17)', async () => {
    const text = `
    Description: This is a multi-line string.
    It contains:
    - Bullet points that should stay
    - Inside the string property
    Final: End
    `;
    const schema = {
      type: 'object',
      properties: {
        Description: { type: 'string' },
        Final: { type: 'string' }
      }
    };
    const result = (await NObjParseNext(text, schema)) as any;
    // `It contains:` is key-shaped at the object's indent, so it ends the value above it and starts a
    // field of its own; the bullet lines under it are inferred as a list (D1). Where the declared keys
    // sit is not part of the rule (D17).
    expect(result.Description).toBe('This is a multi-line string.');
    expect(result['It contains']).toEqual(['Bullet points that should stay', 'Inside the string property']);
    expect(result.Final).toBe('End');
    // the absorbing reading this test used to pin stays reachable, under its name
    const legacy = (await NObjParseNext(text, schema, { boundaries: 'declared-only' })) as any;
    expect(legacy.Description).toContain('- Bullet points that should stay');
    expect(legacy).not.toHaveProperty('It contains');
  });

  it('should handle horizontal rules as item separators in arrays', async () => {
    const text = `
    ---
    Name: Item 1
    ---
    Name: Item 2
    ---
    `;
    const schema = {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          Name: { type: 'string' }
        }
      }
    };
    const result = await NObjParseNext(text, schema);
    expect(result).toHaveLength(2);
    expect(result[0].Name).toBe('Item 1');
    expect(result[1].Name).toBe('Item 2');
  });

  it('should handle keys with special characters and different colon styles', async () => {
    const text = `
    "User-ID"： 123
    'Full Name' : John Doe
    **Status** : Active
    `;
    const schema = {
      type: 'object',
      properties: {
        "User-ID": { type: 'integer' },
        "Full Name": { type: 'string' },
        "Status": { type: 'string' }
      }
    };
    const result = await NObjParseNext(text, schema);
    expect(result).toEqual({
      "User-ID": 123,
      "Full Name": "John Doe",
      "Status": "Active"
    });
  });

  it('should handle oneOf with structural differences', async () => {
    const schema = {
      oneOf: [
        {
          type: 'object',
          properties: {
            command: { type: 'string' },
            args: { type: 'array', items: { type: 'string' } }
          },
          required: ['command']
        },
        {
          type: 'string'
        }
      ]
    };

    const text1 = "Just a plain string";
    const text2 = "command: run\nargs: -v, --debug";

    expect(await NObjParseNext(text1, schema)).toBe("Just a plain string");
    expect(await NObjParseNext(text2, schema)).toEqual({
      command: 'run',
      args: ['-v', '--debug']
    });
  });

  it('should handle empty input and empty object blocks', async () => {
    expect(await NObjParseNext("", { type: 'object' })).toBeUndefined();
    expect(await NObjParseNext("Key: ", {
      type: 'object',
      properties: { Key: { type: 'string' } }
    })).toEqual({ Key: undefined });
  });

  it('should handle string values with quotes', async () => {
    const text = `@weather(location="ChongQing, China")`
    const schema = {
      type: 'array',
      items: {type: 'string'}
    }
    expect(await NObjParseNext(text, schema)).toEqual(['@weather(location="ChongQing, China")']);
  })

  it('should handle empty array', async () => {
    let result = await NObjParseNext("[]", { type: 'array' })
    expect(result).instanceOf(Array);
    expect(result).toHaveLength(0);

    result = await NObjParseNext("items: []", {
      type: 'object',
      properties: { items: { type: 'array', items: { type: 'object'} } }
    })
    expect(result).toEqual({ items: [] });

    result = await NObjParseNext("items: [  ]", {
      type: 'object',
      properties: { items: { type: 'array', items: { type: 'object'} } }
    })
    expect(result).toEqual({ items: [] });

    result = await NObjParseNext("items: [  \r\n  ]", {
      type: 'object',
      properties: { items: { type: 'array', items: { type: 'object'} } }
    })
    expect(result).toEqual({ items: [] });

    result = await NObjParseNext("items: []\nmissing: []", {
      type: 'object',
      properties: { items: { type: 'array', items: { type: 'object'} }, missing: { type: 'array', items: { type: 'object'} } }
    })
    expect(result).toEqual({ items: [], missing: [] });

  });

  it('should handle empty array with code block', async () => {
    const result = await NObjParseNext("```yaml\nitems: []\n```", {
      type: 'object',
      properties: { items: { type: 'array', items: { type: 'object'} } }
    })
    expect(result).toEqual({ items: [] });
  });

  it('should handle yaml code block', async () => {
    const result = await NObjParseNext("```yaml\nitems: >\n  Good\n\n  haha\n```", {
      type: 'object',
      properties: { items: { type: 'string'} }
    })
    expect(result).toEqual({ items: 'Good\nhaha\n' });
  });

});
