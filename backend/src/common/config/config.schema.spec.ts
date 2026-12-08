import { describe, expect, it } from 'bun:test';
import { envSchema } from './config.schema';

describe('envSchema', () => {
  it('accepts a minimal environment and applies mock defaults', () => {
    const parsed = envSchema.parse({
      DATABASE_URL: 'postgres://postgres:postgres@localhost:5432/triage',
    });

    expect(parsed.LLM_PROVIDER).toBe('mock');
    expect(parsed.NOTION_MODE).toBe('mock');
    expect(parsed.PORT).toBe(3000);
  });

  it('rejects a missing DATABASE_URL', () => {
    const result = envSchema.safeParse({});

    expect(result.success).toBe(false);
  });
});

