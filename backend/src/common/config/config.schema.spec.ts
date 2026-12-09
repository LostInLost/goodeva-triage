import { describe, expect, it } from 'bun:test';
import { envSchema } from './config.schema';

describe('envSchema', () => {
  it('accepts a minimal environment and applies mock defaults', () => {
    const parsed = envSchema.parse({
      DATABASE_URL: 'postgres://postgres:postgres@localhost:5432/triage',
    });

    expect(parsed.LLM_PROVIDER).toBe('mock');
    expect(parsed.LLM_CHANNEL_TIMEOUT_MS).toBe(60_000);
    expect(parsed.JEV_ENABLED).toBe(false);
    expect(parsed.JEV_MODEL).toBe('jev-1.14');
    expect(parsed.PORT).toBe(3000);
  });

  it('enables the Jev filter only when explicitly requested', () => {
    const parsed = envSchema.parse({
      DATABASE_URL: 'postgres://postgres:postgres@localhost:5432/triage',
      JEV_ENABLED: 'true',
      JEV_API_KEY: 'test-key',
    });

    expect(parsed.JEV_ENABLED).toBe(true);
    expect(parsed.JEV_API_KEY).toBe('test-key');
  });

  it('rejects a missing DATABASE_URL', () => {
    const result = envSchema.safeParse({});

    expect(result.success).toBe(false);
  });

  it('rejects an LLM base URL with a query string', () => {
    const result = envSchema.safeParse({
      DATABASE_URL: 'postgres://postgres:postgres@localhost:5432/triage',
      LLM_PROVIDER: 'openai',
      LLM_BASE_URL: 'https://llm.test/v1?api-version=2024-01-01',
    });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['LLM_BASE_URL']);
  });
});
