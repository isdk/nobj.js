// SPDX-License-Identifier: Apache-2.0
import { describe, it, expect } from 'vitest';
import { NObjParseNext } from '../src/nobj-parse';

describe('NObjParseNext (Recursive Schema-Guided)', () => {

  it('should parse simple key-value pairs', async () => {
    const text = `
    Name: Alice
    Age: 30
    Role: Engineer
    `;
    const schema = {
      type: 'object',
      properties: {
        Name: { type: 'string' },
        Age: { type: 'integer' },
        Role: { type: 'string' }
      },
      required: ['Name']
    };

    expect(await NObjParseNext(text, schema)).toEqual({
      Name: 'Alice',
      Age: 30,
      Role: 'Engineer'
    });
  });

  it('should handle nested objects (Object inside Object)', async () => {
    const text = `
    User:
      Name: Bob
      Profile:
        Title: Senior Dev
        Level: 5
    Status: Active
    `;
    const schema = {
      type: 'object',
      properties: {
        User: {
          type: 'object',
          properties: {
            Name: { type: 'string' },
            Profile: {
              type: 'object',
              properties: {
                Title: { type: 'string' },
                Level: { type: 'integer' }
              }
            }
          }
        },
        Status: { type: 'string' }
      }
    };

    expect(await NObjParseNext(text, schema)).toEqual({
      User: {
        Name: 'Bob',
        Profile: {
          Title: 'Senior Dev',
          Level: 5
        }
      },
      Status: 'Active'
    });
  });

  it('should parse arrays of simple types', async () => {
    const text = `
    Tags:
      - coding
      - typescript
      - ai
    `;
    const schema = {
      type: 'object',
      properties: {
        Tags: {
          type: 'array',
          items: { type: 'string' }
        }
      }
    };
    expect(await NObjParseNext(text, schema)).toEqual({
      Tags: ['coding', 'typescript', 'ai']
    });
  });

  it('should parse arrays of objects', async () => {
    const text = `
    Employees:
      - Name: Charlie
        Role: Manager
      - Name: Dave
        Role: Intern
    `;
    const schema = {
      type: 'object',
      properties: {
        Employees: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              Name: { type: 'string' },
              Role: { type: 'string' }
            }
          }
        }
      }
    };

    expect(await NObjParseNext(text, schema)).toEqual({
      Employees: [
        { Name: 'Charlie', Role: 'Manager' },
        { Name: 'Dave', Role: 'Intern' }
      ]
    });
  });

  it('should parse arrays of objects with quote', async () => {
    const text = `
- query: "JavaScript 快速排序 实现方式 代码示例"
  purpose: "了解在 JavaScript 中实现快速排序的通用方法，包括递归和原地排序等常见实现方式"
  breadth: "focused"

- query: "JavaScript 快速排序 算法 递归实现 代码示例"
  purpose: "聚焦于使用递归方式实现快速排序的 JavaScript 代码，强调算法逻辑和递归结构"
  breadth: "focused"
`;
    const schema = {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          query: { type: 'string' },
          purpose: { type: 'string' },
          breadth: { type: 'string' },
        }
      }
    };

    expect(await NObjParseNext(text, schema)).toEqual([
        { query: 'JavaScript 快速排序 实现方式 代码示例', purpose: '了解在 JavaScript 中实现快速排序的通用方法，包括递归和原地排序等常见实现方式',  breadth: "focused" },
        { query: 'JavaScript 快速排序 算法 递归实现 代码示例', purpose: '聚焦于使用递归方式实现快速排序的 JavaScript 代码，强调算法逻辑和递归结构',  breadth: "focused" },
    ]);
  });

  it('should handle oneOf (String vs Object)', async () => {
    // Case 1: String
    const text1 = `Result: Success`;
    // Case 2: Object
    const text2 = `
    Result:
      Error: FileNotFound
      Code: 404
    `;

    const schema = {
      type: 'object',
      properties: {
        Result: {
          oneOf: [
            { type: 'string' },
            {
              type: 'object',
              properties: {
                Error: { type: 'string' },
                Code: { type: 'integer' }
              },
              required: ['Error']
            }
          ]
        }
      }
    };

    expect(await NObjParseNext(text1, schema)).toEqual({ Result: 'Success' });
    expect(await NObjParseNext(text2, schema)).toEqual({
      Result: {
        Error: 'FileNotFound',
        Code: 404
      }
    });
  });

  it('should ignore markdown formatting noise', async () => {
    const text = `
    **Project Info**
    ---
    * **Name**: Project X
    * **Cost**: $1000
    ---
    `;
    const schema = {
      type: 'object',
      properties: {
        Name: { type: 'string' },
        Cost: { type: 'string' } // Keeping as string to verify raw extraction first
      }
    };

    // Should clean up '**Name**' to 'Name' and '**' around values if any
    expect(await NObjParseNext(text, schema)).toEqual({
      Name: 'Project X',
      Cost: '$1000'
    });
  });

  it('should parse complex mixed structure', async () => {
    const text = `
    Game: "The Adventure"
    Players:
      1. Name: PlayerOne
         Stats:
           Health: 100
           Mana: 50
      2. Name: PlayerTwo
         Stats:
           Health: 80
           Mana: 100
    Settings:
      Difficulty: Hard
      Mode: Multiplayer
    `;

    const schema = {
      type: 'object',
      properties: {
        Game: { type: 'string' },
        Players: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              Name: { type: 'string' },
              Stats: {
                type: 'object',
                properties: {
                  Health: { type: 'integer' },
                  Mana: { type: 'integer' }
                }
              }
            }
          }
        },
        Settings: {
          type: 'object',
          properties: {
            Difficulty: { type: 'string' },
            Mode: { type: 'string' }
          }
        }
      }
    };

    expect(await NObjParseNext(text, schema)).toEqual({
      Game: 'The Adventure',
      Players: [
        { Name: 'PlayerOne', Stats: { Health: 100, Mana: 50 } },
        { Name: 'PlayerTwo', Stats: { Health: 80, Mana: 100 } }
      ],
      Settings: {
        Difficulty: 'Hard',
        Mode: 'Multiplayer'
      }
    });
  });

  it('should parse type array', async () => {
    const text = `
    **Project Info**
    ---
    * **Name**: Project X
    * **Cost**: null

    * **Name**: Project Y
    * **Cost**: ¥1000
    ---
    `;
    const schema = {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          Name: { type: 'string' },
          Cost: { type: ['string', 'null'] } // Keeping as string to verify raw extraction first
        }
      }
    };

    // Should clean up '**Name**' to 'Name' and '**' around values if any
    expect(await NObjParseNext(text, schema)).toEqual([
      {
        Name: 'Project X',
        Cost: null
      },
      {
        Name: 'Project Y',
        Cost: '¥1000'
      }
    ]);
  });

  it('should parse mix yaml and json text', async () => {
    const text = `
  * "scores": [
    * {
      "name": "提供法国2023年GDP数据",
      "criterion": "需要具体GDP数字",
      "score": 0,
      "evidence": "target 中未提供任何具体的GDP数字，仅提到进行了大量搜索和阅读但未找到确切答案。"
    }
  ],
  * "gaps": [
    "未提供法国2023年GDP的具体数值"
  ],
  * "answer": "未找到法国2023年GDP的具体数据。",
  * "passed": false
    `;
    const schema = {
      type: 'object',
      properties: {
        scores: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              criterion: { type: 'string' },
              score: { type: 'number' },
              evidence: { type: 'string' }
            }
          }
        },
        gaps: {
          type: 'array',
          items: {
            type: 'string'
          }
        },
        answer: {
          type: 'string'
        },
        passed: {
          type: 'boolean'
        },
      }
    };

    // Should clean up '**Name**' to 'Name' and '**' around values if any
    expect(await NObjParseNext(text, schema)).toEqual({
      scores: [
        {
          name: '提供法国2023年GDP数据',
          criterion: '需要具体GDP数字',
          score: 0,
          evidence: 'target 中未提供任何具体的GDP数字，仅提到进行了大量搜索和阅读但未找到确切答案。'
        }
      ],
      gaps: [
        '未提供法国2023年GDP的具体数值'
      ],
      answer: '未找到法国2023年GDP的具体数据。',
      passed: false,
    })
  });

  it('should parse mix multi-line markdown text', async () => {
    const text = `
* "gaps": ["搜索工具返回的结果与目标（法国人口）无关，均为关于AI模型DeepSeek的讨论，未能获取到法国人口的具体数值、统计年份及数据来源。"]
* "answer": 抱歉，刚才的搜索工具返回了不相关的结果（关于AI模型DeepSeek的讨论），未能直接获取到法国人口的最新数据。

根据我现有的知识库（截至2024年初）：
法国的人口约为 **6800万** 至 **6850万** 之间。
*   **具体数值**：根据法国国家统计与经济研究所（INSEE）的数据，2024年初法国人口约为 **6850万**。
*   **数据来源**：法国国家统计与经济研究所 (INSEE)。
*   **统计年份**：2024年（基于2023年普查及估算数据）。

如果您需要更精确的实时数据或特定年份的详细报告，建议直接访问 INSEE 官网或世界银行数据库。

* "resolved": false`;
    const schema = {
      type: 'object',
      properties: {
        gaps: {
          type: 'array',
          items: {
            type: 'string'
          }
        },
        answer: {
          type: 'string'
        },
        resolved: {
          type: 'boolean'
        },
      }
    };

    // emphasis around a label is grammar, not part of the name, and a prose line that is key-shaped
    // (`label（annotation）：value`) is a field line — so the long answer ends at the first one (D17).
    // The absorbing reading this test used to pin is now the compatibility arm, asserted below.
    expect(await NObjParseNext(text, schema)).toEqual({
      gaps: [
        '搜索工具返回的结果与目标（法国人口）无关，均为关于AI模型DeepSeek的讨论，未能获取到法国人口的具体数值、统计年份及数据来源。'
      ],
      answer: '抱歉，刚才的搜索工具返回了不相关的结果（关于AI模型DeepSeek的讨论），未能直接获取到法国人口的最新数据。',
      resolved: false,
      '根据我现有的知识库': '法国的人口约为 **6800万** 至 **6850万** 之间。',
      '具体数值': '根据法国国家统计与经济研究所（INSEE）的数据，2024年初法国人口约为 **6850万**。',
      '数据来源': '法国国家统计与经济研究所 (INSEE)。',
      '统计年份': '2024年（基于2023年普查及估算数据）。\n如果您需要更精确的实时数据或特定年份的详细报告，建议直接访问 INSEE 官网或世界银行数据库。'
    })
    // mid-line emphasis inside a value stays verbatim (D12); only line-wrapping markers are unwrapped
    expect((await NObjParseNext(text, schema))['根据我现有的知识库']).toContain('**6800万**')
    // boundaries: 'declared-only' — the old reading, still reachable and named
    expect((await NObjParseNext(text, schema, { boundaries: 'declared-only' })).answer).toContain('*   **具体数值**')
  });

  it('should parse unquoted values with trailing commas', async () => {
    const text = `
    * name: 1,
    * description: some text,
    * is_active: true,
    `;
    const schema = {
      type: 'object',
      properties: {
        name: { type: 'string' },
        description: { type: 'string' },
        is_active: { type: 'boolean' }
      }
    };

    expect(await NObjParseNext(text, schema)).toEqual({
      name: "1",
      description: 'some text',
      is_active: true
    });
  });
});
