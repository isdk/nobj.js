// SPDX-License-Identifier: Apache-2.0
import { describe, it, expect } from 'vitest';

import { NObjParseNext } from '../src/nobj-parse';

describe('NObjParseNext additionalProperties and patternProperties', () => {
  it('should support additionalProperties: true', async () => {
    const schema = {
      type: 'object',
      properties: {
        name: { type: 'string' }
      },
      additionalProperties: true
    };
    const text = `
name: 张三
age: 18
city: 北京
    `;
    const result = await NObjParseNext(text, schema);
    expect(result).toEqual({
      name: '张三',
      age: 18,
      city: '北京'
    });
  });

  it('should support additionalProperties with specific schema', async () => {
    const schema = {
      type: 'object',
      properties: {
        name: { type: 'string' }
      },
      additionalProperties: { type: 'number' }
    };
    const text = `
name: 张三
score: 95
    `;
    const result = await NObjParseNext(text, schema);
    expect(result).toEqual({
      name: '张三',
      score: 95
    });
  });

  it('should support patternProperties', async () => {
    const schema = {
      type: 'object',
      properties: {
        name: { type: 'string' }
      },
      patternProperties: {
        '^S_': { type: 'string' },
        '^I_': { type: 'integer' }
      },
      additionalProperties: false
    };
    const text = `
name: Test
S_comment: This is a string
I_count: 42
    `;
    const result = await NObjParseNext(text, schema);
    expect(result).toEqual({
      name: 'Test',
      S_comment: 'This is a string',
      I_count: 42
    });
  });

  it('should ignore dynamic keys if additionalProperties is false', async () => {
    const schema = {
      type: 'object',
      properties: {
        name: { type: 'string' }
      },
      additionalProperties: false
    };
    const text = `
name: 张三
age: 18
    `;
    const result = await NObjParseNext(text, schema);
    expect(result).toEqual({
      name: '张三'
    });
  });

  it('should respect base indentation for dynamic keys', async () => {
    const schema = {
      type: 'object',
      properties: {
        info: {
          type: 'object',
          properties: {
            name: { type: 'string' }
          },
          additionalProperties: true
        }
      }
    };
    const text = `
info:
  name: 张三
  age: 18
outside: 123
    `;
    const result = await NObjParseNext(text, schema);
    expect(result.info).toEqual({
      name: '张三',
      age: 18
    });
    // 'outside' is not part of 'info' because its indent is different
  });

  it('should support dynamic keys with markdown and quotes', async () => {
     const schema = {
       type: 'object',
       additionalProperties: true
     };
     const text = `
**Age**: 18
"City": 北京
*Score*: 100
     `;
     const result = await NObjParseNext(text, schema);
     expect(result).toEqual({
       Age: 18,
       City: '北京',
       Score: 100
     });
  });

  // Rulings D10 and D11 reversed an earlier stricter grammar: two implementations had diverged
  // because the spec never said what a key is. A multi-word label is a key;
  // `criteria/cases/60-field-label-grammar.json` fl-001 in `@isdk/nobj-paper` is the case.
  it('should support multi-word dynamic keys (ruling D11)', async () => {
    const schema = {
      type: 'object',
      additionalProperties: true
    };
    const text = `
First Name: 张
Last Name: 三
    `;
    const result = await NObjParseNext(text, schema);
    expect(result).toEqual({ 'First Name': '张', 'Last Name': '三' });
  });

  it('should prioritize properties over patternProperties and additionalProperties', async () => {
    const schema = {
      type: 'object',
      properties: {
        fixed: { type: 'string' }
      },
      patternProperties: {
        '^f': { type: 'number' }
      },
      additionalProperties: { type: 'boolean' }
    };
    const text = `
fixed: hello
f_dynamic: 123
other: yes
    `;
    const result = await NObjParseNext(text, schema);
    expect(result).toEqual({
      fixed: 'hello', // Should be string, not number from pattern
      f_dynamic: 123, // Should be number from pattern
      other: true     // Should be boolean from additional
    });
  });

  it('should handle nested objects with independent baseIndents', async () => {
    const schema = {
      type: 'object',
      additionalProperties: {
        type: 'object',
        additionalProperties: true
      }
    };
    const text = `
parent:
  child:
    grandchild: value
    more: info
  anotherChild:
    key: val
    `;
    const result = await NObjParseNext(text, schema);
    expect(result).toEqual({
      parent: {
        child: {
          grandchild: 'value',
          more: 'info'
        },
        anotherChild: {
          key: 'val'
        }
      }
    });
  });

  it('should support objects with only additionalProperties (empty properties)', async () => {
    const schema = {
      type: 'object',
      additionalProperties: { type: 'number' }
    };
    const text = `
    FirstKey: 1
    SecondKey: 2
    `;
    const result = await NObjParseNext(text, schema);
    expect(result).toEqual({
      FirstKey: 1,
      SecondKey: 2
    });
  });

  it('should support Chinese keys and full-width colons', async () => {
    const schema = {
      type: 'object',
      additionalProperties: true
    };
    const text = `
姓名：张三
年龄: 18
*职业*：工程师
    `;
    const result = await NObjParseNext(text, schema);
    expect(result).toEqual({
      姓名: '张三',
      年龄: 18,
      职业: '工程师'
    });
  });

  it('should support implicit lists mixed with additionalProperties', async () => {
    const schema = {
      type: 'object',
      properties: {
        items: {
          type: 'array',
          items: {
            type: 'object',
            properties: { id: { type: 'integer' } },
            additionalProperties: true
          }
        }
      }
    };
    const text = `
items:
  id: 1
  name: Alpha
  id: 2
  name: Beta
    `;
    const result = await NObjParseNext(text, schema);
    expect(result.items).toEqual([
      { id: 1, name: 'Alpha' },
      { id: 2, name: 'Beta' }
    ]);
  });

  describe('Strict Object Inference', () => {
    it('should infer an object when all lines at base indent are keys', async () => {
      const schema = { additionalProperties: true }; // No type: 'object'
      const text = `
key1: value1
key2: value2
      `;
      const result = await NObjParseNext(text, schema);
      expect(result).toEqual({ key1: 'value1', key2: 'value2' });
    });

    it('should fallback to string when a line at base indent is NOT a key', async () => {
      const schema = { additionalProperties: true };
      const text = `
key1: value1
This is not a key
key2: value2
      `;
      const result = await NObjParseNext(text, schema);
      // It should NOT be an object, but a single string
      expect(result).toBe('key1: value1\nThis is not a key\nkey2: value2');
    });

    it('should fallback to string when a line at base indent is NOT a key in embed object', async () => {
      const schema = { additionalProperties: true };
      const text = `
key1: value1
notObj:
  a: 1
  b: 2
  this is not a key
key2: value2
      `;
      const result = await NObjParseNext(text, schema);
      expect(result).toStrictEqual({
        key1: 'value1',
        notObj: 'a: 1\nb: 2\nthis is not a key',
        key2: 'value2',
      });
    });

    it('should allow multi-line values in inferred objects', async () => {
      const schema = { additionalProperties: true };
      const text = `
key1: value1
  more content
  even more
key2: value2
      `;
      const result = await NObjParseNext(text, schema);
      expect(result).toEqual({
        key1: 'value1\nmore content\neven more',
        key2: 'value2'
      });
    });

    it('should not infer object for single line without colon', async () => {
      const schema = { additionalProperties: true };
      const text = 'Just a plain string';
      const result = await NObjParseNext(text, schema);
      expect(result).toBe('Just a plain string');
    });

    it('should handle deeply nested inferred objects', async () => {
      const schema = { additionalProperties: true };
      const text = `
a:
  b:
    c: 1
      `;
      const result = await NObjParseNext(text, schema);
      expect(result).toEqual({ a: { b: { c: 1 } } });
    });
  });
});
