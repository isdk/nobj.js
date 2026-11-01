// SPDX-License-Identifier: Apache-2.0
import { describe, it, expect } from 'vitest';
import { NObjParseNext } from '../src/nobj-parse';

describe('NObjParseNext skipDirectives', () => {

  it('should skip properties with default $source directive in schema', async () => {
    const text = `
    Name: Alice
    $source: some_source_val
    Age: 30
    `;
    const schema = {
      type: 'object',
      properties: {
        Name: { type: 'string' },
        $source: { type: 'string' }, // Even if defined as a property key, it should be skipped if we define it as a directive
        Age: { type: 'number' },
        ExternalData: {
          type: 'string',
          $source: 'external_api'
        }
      },
      additionalProperties: true
    };

    const result = await NObjParseNext(text, schema);

    // Name and Age should be parsed
    expect(result.Name).toBe('Alice');
    expect(result.Age).toBe(30);

    // ExternalData has $source in its schema, so it should be skipped
    expect(result.ExternalData).toBeUndefined();

    // $source itself (if defined as a property) might be skipped if it's treated as a directive
    // In our implementation, we skip any property whose schema contains the directive.
    // If the property KEY itself is $source, and its schema is empty or doesn't contain $source,
    // it would be parsed UNLESS it's in the text and we skip it there.
  });

  it('should skip properties with custom skip directives', async () => {
    const text = `
    Name: Alice
    Age: 30
    Secret: ignore me
    `;
    const schema = {
      type: 'object',
      properties: {
        Name: { type: 'string' },
        Age: { type: 'number' },
        Secret: {
          type: 'string',
          $hidden: true
        }
      }
    };

    // Skip properties with $hidden
    const result = await NObjParseNext(text, schema, { skipDirectives: ['$hidden'] });

    expect(result.Name).toBe('Alice');
    expect(result.Age).toBe(30);
    expect(result.Secret).toBeUndefined();
  });

  it('should ignore skip directives in text when scanning for dynamic properties', async () => {
    const text = `
    Name: Alice
    $source: some_value
    Other: important
    `;
    const schema = {
      type: 'object',
      properties: {
        Name: { type: 'string' }
      },
      additionalProperties: true
    };

    const result = await NObjParseNext(text, schema);

    expect(result.Name).toBe('Alice');
    expect(result.Other).toBe('important');
    // $source should be ignored and not appear in result even with additionalProperties: true
    expect(result['$source']).toBeUndefined();
  });

  it('should skip properties with aliases (name field in schema) and directives', async () => {
    const text = `
    User Name: Alice
    Data Source: skip me
    User Age: 30
    `;
    const schema = {
      type: 'object',
      properties: {
        userName: { name: 'User Name', type: 'string' },
        userAge: { name: 'User Age', type: 'number' },
        dataSource: {
          name: 'Data Source',
          type: 'string',
          $source: '...'
        }
      }
    };

    const result = await NObjParseNext(text, schema);
    expect(result.userName).toBe('Alice');
    expect(result.userAge).toBe(30);
    expect(result.dataSource).toBeUndefined();
  });

  it('should support multiple directives in skipDirectives', async () => {
    const text = `
    A: 1
    B: 2
    C: 3
    D: 4
    `;
    const schema = {
      type: 'object',
      properties: {
        A: { type: 'number' },
        B: { type: 'number', $internal: true },
        C: { type: 'number', $hidden: true },
        D: { type: 'number' }
      }
    };

    const result = await NObjParseNext(text, schema, { skipDirectives: ['$internal', '$hidden'] });
    expect(result).toEqual({ A: 1, D: 4 });
  });

  it('should handle nested objects with directives', async () => {
    const text = `
    Project:
      Name: AI
      $source: auto
      Version: 1.0
    Status: OK
    `;
    const schema = {
      type: 'object',
      properties: {
        Project: {
          type: 'object',
          properties: {
            Name: { type: 'string' },
            Version: { type: 'string' },
            Source: { type: 'string', $source: '...' }
          }
        },
        Status: { type: 'string' }
      }
    };

    const result = await NObjParseNext(text, schema);
    expect(result).toEqual({
      Project: {
        Name: 'AI',
        Version: '1.0'
      },
      Status: 'OK'
    });
  });

  it('should handle directives in array items', async () => {
    const text = `
    Users:
      - Name: Alice
        $source: ...
      - Name: Bob
        $source: ...
    `;
    const schema = {
      type: 'object',
      properties: {
        Users: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              Name: { type: 'string' },
              Source: { type: 'string', $source: '...' }
            }
          }
        }
      }
    };

    const result = await NObjParseNext(text, schema);
    expect(result.Users).toEqual([
      { Name: 'Alice' },
      { Name: 'Bob' }
    ]);
  });

  it('should handle directives at the end of object without polluting', async () => {
    const text = `
    Name: Alice
    Age: 30
    $source: skip at the end
    `;
    const schema = {
      type: 'object',
      properties: {
        Name: { type: 'string' },
        Age: { type: 'number' }
      }
    };

    const result = await NObjParseNext(text, schema);
    expect(result).toEqual({
      Name: 'Alice',
      Age: 30
    });
  });

  it('should work with parseImplicitList fallback', async () => {
    const text = `
    Name: Alice
    $source: skip
    Name: Bob
    $source: skip again
    `;
    const schema = {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          Name: { type: 'string' },
          HiddenField: { type: 'string', $source: '...' }
        }
      }
    };

    const result = await NObjParseNext(text, schema);
    expect(result).toHaveLength(2);
    expect(result[0].Name).toBe('Alice');
    expect(result[1].Name).toBe('Bob');
    expect(result[0].HiddenField).toBeUndefined();
  });

  it('should work with oneOf speculative parsing', async () => {
    const text = `
    $source: val
    Age: 30
    `;
    const schema = {
      oneOf: [
        {
          type: 'object',
          properties: {
            Name: { type: 'string' }
          }
        },
        {
          type: 'object',
          properties: {
            Age: { type: 'number' },
            Other: { type: 'string', $source: '...' }
          }
        }
      ]
    };

    const result = await NObjParseNext(text, schema);
    expect(result.Age).toBe(30);
    expect(result.Other).toBeUndefined();
  });

  it('should handle interleaved directives and normal properties', async () => {
    const text = `
    $source: s1
    Name: Alice
    $hidden: h1
    Age: 30
    $other: o1
    Version: 1
    `;
    const schema = {
      type: 'object',
      properties: {
        Name: { type: 'string' },
        Age: { type: 'number' },
        Version: { type: 'number' }
      }
    };
    const result = await NObjParseNext(text, schema, { skipDirectives: ['$source', '$hidden', '$other'] });
    expect(result).toEqual({
      Name: 'Alice',
      Age: 30,
      Version: 1
    });
  });

  it('should recognize directives with markdown noise', async () => {
    const text = `
    * **$source**: skip this
    Name: Alice
    - **$hidden**: secret
    Age: 30
    `;
    const schema = {
      type: 'object',
      properties: {
        Name: { type: 'string' },
        Age: { type: 'number' }
      }
    };
    const result = await NObjParseNext(text, schema, { skipDirectives: ['$source', '$hidden'] });
    expect(result).toEqual({
      Name: 'Alice',
      Age: 30
    });
  });

  it('should handle directives in implicit list fallback', async () => {
    const text = `
    Name: Alice
    $source: s1
    Name: Bob
    $source: s2
    `;
    const schema = {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          Name: { type: 'string' },
          Source: { type: 'string', $source: '...' }
        }
      }
    };
    const result = await NObjParseNext(text, schema);
    expect(result).toEqual([
      { Name: 'Alice' },
      { Name: 'Bob' }
    ]);
  });

  it('should handle directive as the first line of an object', async () => {
    const text = `
    $source: initial skip
    Name: Alice
    `;
    const schema = {
      type: 'object',
      properties: {
        Name: { type: 'string' }
      }
    };
    const result = await NObjParseNext(text, schema);
    expect(result).toEqual({ Name: 'Alice' });
  });

  it('should handle directive with empty value', async () => {
    const text = `
    Name: Alice
    $source:
    Age: 30
    `;
    const schema = {
      type: 'object',
      properties: {
        Name: { type: 'string' },
        Age: { type: 'number' }
      }
    };
    const result = await NObjParseNext(text, schema);
    expect(result).toEqual({
      Name: 'Alice',
      Age: 30
    });
  });

  it('should handle deep nesting with skipDirectives', async () => {
    const text = `
    Level1:
      $source: L1
      Level2:
        $source: L2
        Name: Deep
    `;
    const schema = {
      type: 'object',
      properties: {
        Level1: {
          type: 'object',
          properties: {
            Level2: {
              type: 'object',
              properties: {
                Name: { type: 'string' }
              }
            }
          }
        }
      }
    };
    const result = await NObjParseNext(text, schema);
    expect(result).toEqual({
      Level1: {
        Level2: {
          Name: 'Deep'
        }
      }
    });
  });

  it('should handle directives with annotations and quotes', async () => {
    const text = `
    "$source" (auto-filled): skip me
    '$hidden': also skip
    Name: Alice
    `;
    const schema = {
      type: 'object',
      properties: {
        Name: { type: 'string' }
      }
    };
    const result = await NObjParseNext(text, schema, { skipDirectives: ['$source', '$hidden'] });
    expect(result).toEqual({ Name: 'Alice' });
  });

  it('should skip dynamic properties if additionalProperties schema has directive', async () => {
    const text = `
    Name: Alice
    DynamicField: some value
    `;
    const schema = {
      type: 'object',
      properties: {
        Name: { type: 'string' }
      },
      additionalProperties: {
        type: 'string',
        $source: 'dynamic_provider'
      }
    };
    const result = await NObjParseNext(text, schema);
    // DynamicField matches additionalProperties, but its schema has $source
    expect(result).toEqual({ Name: 'Alice' });
    expect(result.DynamicField).toBeUndefined();
  });

  it('should skip properties matching patternProperties with directive', async () => {
    const text = `
    Name: Alice
    temp_field: skip me
    status: OK
    `;
    const schema = {
      type: 'object',
      properties: {
        Name: { type: 'string' },
        status: { type: 'string' }
      },
      patternProperties: {
        '^temp_': {
          type: 'string',
          $source: 'temp_storage'
        }
      }
    };
    const result = await NObjParseNext(text, schema);
    expect(result).toEqual({ Name: 'Alice', status: 'OK' });
    expect(result.temp_field).toBeUndefined();
  });

  it('should switch candidates in oneOf when one is skipped by directive', async () => {
    const text = `
    Name: Alice
    `;
    const schema = {
      oneOf: [
        {
          type: 'object',
          properties: {
            Name: { type: 'string', $source: '...' }
          },
          required: ['Name']
        },
        {
          type: 'object',
          properties: {
            Name: { type: 'string' }
          }
        }
      ]
    };
    const result = await NObjParseNext(text, schema);
    // The first candidate should be skipped because its only required property has $source
    // and thus won't be matched in the text, so hasKey will be false in parseOneOf
    expect(result.Name).toBe('Alice');
  });

  it('should skip entire array items if items schema has directive', async () => {
    const text = `
    Items:
      - val1
      - val2
    `;
    const schema = {
      type: 'object',
      properties: {
        Items: {
          type: 'array',
          items: {
            type: 'string',
            $source: 'sourced_items'
          }
        }
      }
    };
    const result = await NObjParseNext(text, schema);
    // Each item should be skipped during parsing
    // Based on current parseArray logic, it might return [undefined, undefined]
    // or we might want to filter them out. Let's check current behavior.
    expect(result.Items[0]).toBeUndefined();
  });

  it('should handle property name collisions with skipDirectives', async () => {
    const text = `
    source: real value
    $source: skip this
    `;
    const schema = {
      type: 'object',
      properties: {
        source: { type: 'string' },
        other: { type: 'string', $source: '...' }
      },
      additionalProperties: true
    };
    const result = await NObjParseNext(text, schema);
    expect(result.source).toBe('real value');
    expect(result['$source']).toBeUndefined();
  });

  it('should recognize directives with complex values and symbols', async () => {
    const text = `
    Name: Alice
    $source: value : with * and - and **symbols**
    Age: 30
    `;
    const schema = {
      type: 'object',
      properties: {
        Name: { type: 'string' },
        Age: { type: 'number' }
      }
    };
    const result = await NObjParseNext(text, schema);
    expect(result).toEqual({ Name: 'Alice', Age: 30 });
  });

  it('should skip entire node if root schema has directive', async () => {
    const text = `
    Name: Alice
    `;
    const schema = {
      type: 'object',
      $source: 'whole_object_is_sourced',
      properties: {
        Name: { type: 'string' }
      }
    };
    const result = await NObjParseNext(text, schema);
    expect(result).toBeUndefined();
  });

  it('should skip specific candidate in oneOf if it has directive', async () => {
    const text = `
    Name: Alice
    Age: 30
    `;
    const schema = {
      oneOf: [
        {
          type: 'object',
          $source: 'sourced_version',
          properties: {
            Name: { type: 'string' }
          }
        },
        {
          type: 'object',
          properties: {
            Name: { type: 'string' },
            Age: { type: 'number' }
          }
        }
      ]
    };
    const result = await NObjParseNext(text, schema);
    // Should skip the first one even though Name: Alice is in text
    expect(result.Age).toBe(30);
  });

  it('should handle extreme name collisions: source, $source, and directive $source', async () => {
    const text = `
    source: real
    $source: fake
    `;
    const schema = {
      type: 'object',
      properties: {
        source: { type: 'string' },
        $source: { type: 'string' }, // This property key is $source, but its schema HAS NO directive
        external: { type: 'string', $source: '...' } // This property is skipped
      }
    };
    const result = await NObjParseNext(text, schema);
    expect(result).toEqual({
      source: 'real',
      $source: 'fake'
    });
  });

  it('should result in empty object if only directives are present', async () => {
    const text = `
    $source: s1
    $hidden: h1
    `;
    const schema = {
      type: 'object',
      properties: {
        Name: { type: 'string' }
      }
    };
    const result = await NObjParseNext(text, schema, { skipDirectives: ['$source', '$hidden'] });
    expect(result).toEqual({});
  });

  it('should handle multi-line directive values without polluting next property', async () => {
    const text = `
    $source: this is a
      multi-line
      directive value
    Name: Alice
    `;
    const schema = {
      type: 'object',
      properties: {
        Name: { type: 'string' }
      }
    };
    const result = await NObjParseNext(text, schema);
    expect(result).toEqual({ Name: 'Alice' });
  });

  it('should distinguish between $source directive and datasource property', async () => {
    const text = `
    datasource: my_db
    $source: skip
    `;
    const schema = {
      type: 'object',
      properties: {
        datasource: { type: 'string' }
      },
      additionalProperties: true
    };
    const result = await NObjParseNext(text, schema);
    expect(result.datasource).toBe('my_db');
    expect(result['$source']).toBeUndefined();
  });

  it('should handle complex mixed markdown list with directives', async () => {
    const text = `
    * List Item 1
    * $source: skip in list
    * List Item 2
    `;
    const schema = {
      type: 'array',
      items: {
        oneOf: [
          { type: 'object', properties: { Name: { type: 'string' } } },
          { type: 'string' }
        ]
      }
    };
    const result = await NObjParseNext(text, schema);
    // Should filter out the item that is only a directive
    expect(result).toEqual(['List Item 1', 'List Item 2']);
  });

  it('should ignore indented pseudo-directives inside multi-line values', async () => {
    const text = `
    Description: This is a long
      $source: this is not a directive
      because it is indented deeper
    Name: Alice
    `;
    const schema = {
      type: 'object',
      properties: {
        Description: { type: 'string' },
        Name: { type: 'string' }
      }
    };
    const result = await NObjParseNext(text, schema);
    expect(result.Name).toBe('Alice');
    // The $source line should be part of Description
    expect(result.Description).toContain('$source: this is not a directive');
  });

  it('should respect base indent for directive boundaries', async () => {
    const text = `
    Project:
      Name: AI
     $source: wrong indent
      Version: 1.0
    `;
    const schema = {
      type: 'object',
      properties: {
        Project: {
          type: 'object',
          properties: {
            Name: { type: 'string' },
            Version: { type: 'string' }
          }
        }
      }
    };
    const result = await NObjParseNext(text, schema);
    // Because $source is at indent 5 (Project is at 4, Name is at 6),
    // it doesn't match the baseIndent (6) of Project's properties.
    // So it should be part of Name's value.
    expect(result.Project.Name).toContain('$source: wrong indent');
    expect(result.Project.Version).toBe('1.0');
  });

  it('should not treat $source without colon as a directive', async () => {
    const text = `
    $source
    Name: Alice
    `;
    const schema = {
      type: 'object',
      properties: {
        Name: { type: 'string' }
      },
      additionalProperties: true
    };
    const result = await NObjParseNext(text, schema);
    // Without a colon, it's just a line of text, not a key.
    // Since it's before any key, it might be ignored or handled as root noise.
    expect(result.Name).toBe('Alice');
    expect(result['$source']).toBeUndefined();
  });

});
