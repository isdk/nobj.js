// SPDX-License-Identifier: Apache-2.0
import { describe, it, expect } from 'vitest';
import { NObjParseNext } from '../src/nobj-parse';

describe('NObjParseNext with name enhancement', () => {
  const schema = {
    type: 'object',
    properties: {
      essence: { type: 'string', name: 'result' },
      author: { type: 'string' }
    },
    additionalProperties: false
  };

  it('should parse property using its name alias', async () => {
    const text = "* result: hello\n* author: riceball";
    const result = await NObjParseNext(text, schema);
    expect(result).toEqual({
      essence: 'hello',
      author: 'riceball'
    });
  });

  it('should parse property using its original key as well as its name (alias, owner ruling 2026-11-08)', async () => {
    // Previous behaviour was "Strict Replacement": declaring `name` disabled the canonical key,
    // and the unmatched `essence:` line was then absorbed into the previous value - the worst
    // outcome (value corruption, not just a missing field).
    // Model output must not be presupposed, so the canonical key and the display name are aliases.
    const text = "* essence: hello\n* author: riceball";
    const result = await NObjParseNext(text, schema);
    expect(result).toEqual({
      essence: 'hello',
      author: 'riceball'
    });
  });

  it('should work with implicit lists and names', async () => {
    const itemSchema = {
      type: 'object',
      properties: {
        title: { type: 'string', name: '标题' },
        content: { type: 'string', name: '内容' }
      }
    };
    const arraySchema = {
      type: 'array',
      items: itemSchema
    };

    const text = `
标题: 第一篇
内容: 这里的文本

标题: 第二篇
内容: 更多文本
    `;
    const result = await NObjParseNext(text, arraySchema);
    expect(result).toEqual([
      { title: '第一篇', content: '这里的文本' },
      { title: '第二篇', content: '更多文本' }
    ]);
  });

  it('should work with speculative parsing in oneOf', async () => {
    const schema = {
      oneOf: [
        {
          type: 'object',
          properties: {
            command: { type: 'string', name: '指令' },
            args: { type: 'array', name: '参数', items: { type: 'string' } }
          },
          required: ['command']
        },
        {
          type: 'object',
          properties: {
            message: { type: 'string', name: '消息' }
          },
          required: ['message']
        }
      ]
    };

    const text1 = "指令: test\n参数: a, b";
    const result1 = await NObjParseNext(text1, schema);
    expect(result1).toEqual({ command: 'test', args: ['a', 'b'] });

    const text2 = "消息: hello world";
    const result2 = await NObjParseNext(text2, schema);
    expect(result2).toEqual({ message: 'hello world' });
  });
});
