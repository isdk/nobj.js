// SPDX-License-Identifier: Apache-2.0
import { describe, it, expect } from 'vitest';
import { NObjParseNext } from '../src/nobj-parse';

describe('NObjParseNext with x-sep', () => {
  it('should parse array using string x-sep', async () => {
    const text = 'item1; item2; item3';
    const schema = {
      type: 'array',
      'x-sep': ';',
      items: { type: 'string' }
    };
    const result = await NObjParseNext(text, schema);
    expect(result).toEqual(['item1', 'item2', 'item3']);
  });

  it('should parse array using RegExp x-sep', async () => {
    const text = 'item1; item2| item3';
    const schema = {
      type: 'array',
      'x-sep': /[;|]/,
      items: { type: 'string' }
    };
    const result = await NObjParseNext(text, schema);
    expect(result).toEqual(['item1', 'item2', 'item3']);
  });

  it('should handle nested structures within x-sep separated items', async () => {
    const text = '(a; b); (c; d)';
    const schema = {
      type: 'array',
      'x-sep': ';',
      items: { type: 'string' }
    };
    const result = await NObjParseNext(text, schema);
    expect(result).toEqual(['(a; b)', '(c; d)']);
  });

  it('should take precedence over markdown lists when x-sep is present', async () => {
    const text = '- item1\n- item2';
    const schema = {
      type: 'array',
      'x-sep': '\n',
      items: { type: 'string' }
    };
    const result = await NObjParseNext(text, schema);
    expect(result).toEqual(['- item1', '- item2']);
  });

  it('should handle multi-character string x-sep', async () => {
    const text = 'item1 <-> item2 <-> item3';
    const schema = {
      type: 'array',
      'x-sep': ' <-> ',
      items: { type: 'string' }
    };
    const result = await NObjParseNext(text, schema);
    expect(result).toEqual(['item1', 'item2', 'item3']);
  });

  it('should handle empty elements (filter them out by default)', async () => {
    const text = 'item1;;item3;';
    const schema = {
      type: 'array',
      'x-sep': ';',
      items: { type: 'string' }
    };
    const result = await NObjParseNext(text, schema);
    expect(result).toEqual(['item1', 'item3']);
  });

  it('should protect separator inside quotes', async () => {
    const text = '"a;b"; c; "d;e"';
    const schema = {
      type: 'array',
      'x-sep': ';',
      items: { type: 'string' }
    };
    const result = await NObjParseNext(text, schema);
    expect(result).toEqual(['a;b', 'c', 'd;e']);
  });

  it('should protect separator inside brackets and parentheses', async () => {
    const text = '(a;b); [c;d]; {e;f}';
    const schema = {
      type: 'array',
      'x-sep': ';',
      items: { type: 'string' }
    };
    const result = await NObjParseNext(text, schema);
    // Note: parsePrimitive strips leading/trailing [ { but NOT (
    // So (a;b) remains, while [c;d] becomes c;d
    expect(result).toEqual(['(a;b)', 'c;d', 'e;f']);
  });

  it('should parse object array using x-sep', async () => {
    const text = 'name: Alice, age: 30 | name: Bob, age: 25';
    const schema = {
      type: 'array',
      'x-sep': '|',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          age: { type: 'number' }
        }
      }
    };
    const result = await NObjParseNext(text, schema);
    expect(result).toEqual([
      { name: 'Alice', age: 30 },
      { name: 'Bob', age: 25 }
    ]);
  });

  it('should handle nested arrays with different x-sep', async () => {
    const text = 'a, b; c, d';
    const schema = {
      type: 'array',
      'x-sep': ';',
      items: {
        type: 'array',
        'x-sep': ',',
        items: { type: 'string' }
      }
    };
    const result = await NObjParseNext(text, schema);
    expect(result).toEqual([['a', 'b'], ['c', 'd']]);
  });

  it('should handle separators inside property values (protected by brackets/quotes)', async () => {
    const text = 'name: "Alice; Smith", age: 30 | name: Bob, info: [age: 25; city: NY]';
    const schema = {
      type: 'array',
      'x-sep': '|',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          age: { type: 'number' },
          info: { type: 'string' }
        }
      }
    };
    const result = await NObjParseNext(text, schema);
    expect(result).toEqual([
      { name: 'Alice; Smith', age: 30 },
      { name: 'Bob', info: 'age: 25; city: NY' }
    ]);
  });

  it('should work with oneOf schema', async () => {
    const text = '1; true; hello';
    const schema = {
      type: 'array',
      'x-sep': ';',
      items: {
        oneOf: [
          { type: 'integer' },
          { type: 'boolean' },
          { type: 'string' }
        ]
      }
    };
    const result = await NObjParseNext(text, schema);
    expect(result).toEqual([1, true, 'hello']);
  });

  it('should treat items starting with list markers as normal items when x-sep is present', async () => {
    const text = '- item1; * item2; 1. item3';
    const schema = {
      type: 'array',
      'x-sep': ';',
      items: { type: 'string' }
    };
    const result = await NObjParseNext(text, schema);
    expect(result).toEqual(['- item1', '* item2', '1. item3']);
  });

  it('should handle oneOf with object and string items', async () => {
    const text = 'name: Alice, age: 30 | "just a string"';
    const schema = {
      type: 'array',
      'x-sep': '|',
      items: {
        oneOf: [
          {
            type: 'object',
            properties: {
              name: { type: 'string' },
              age: { type: 'number' }
            }
          },
          { type: 'string' }
        ]
      }
    };
    const result = await NObjParseNext(text, schema);
    expect(result).toEqual([
      { name: 'Alice', age: 30 },
      'just a string'
    ]);
  });

  it('should respect escaped separators', async () => {
    const text = 'item1\\;stillItem1; item2';
    const schema = {
      type: 'array',
      'x-sep': ';',
      items: { type: 'string' }
    };
    const result = await NObjParseNext(text, schema);
    // Note: splitBySeparator should not split at \;
    // and parsePrimitive should probably unescape it (though that's a separate concern, let's see)
    expect(result).toEqual(['item1;stillItem1', 'item2']);
  });
});
