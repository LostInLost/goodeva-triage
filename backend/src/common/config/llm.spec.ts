import { describe, expect, it } from 'bun:test';
import { DEFAULT_LLM_BASE_URLS, resolveLlmConnection } from './llm';

describe('resolveLlmConnection', () => {
  it('returns null for the mock provider', () => {
    expect(resolveLlmConnection({ provider: 'mock', apiKey: 'key', model: 'm' })).toBeNull();
  });

  it('returns null when the key, model, or base URL is missing', () => {
    expect(resolveLlmConnection({ provider: 'openai', model: 'm' })).toBeNull();
    expect(resolveLlmConnection({ provider: 'openai', apiKey: 'key' })).toBeNull();
    expect(resolveLlmConnection({ provider: 'unknown', apiKey: 'key', model: 'm' })).toBeNull();
  });

  it('uses the provider default base URL and a sanitised timeout', () => {
    expect(
      resolveLlmConnection({ provider: 'openrouter', apiKey: 'key', model: 'm' }),
    ).toMatchObject({
      providerName: 'openrouter',
      baseUrl: DEFAULT_LLM_BASE_URLS.openrouter,
      timeoutMs: 20_000,
    });
  });

  it('honours an explicit base URL and session id', () => {
    expect(
      resolveLlmConnection({
        provider: 'openai',
        apiKey: 'key',
        model: 'm',
        baseUrl: 'https://proxy.test/v1',
        timeoutMs: 5_000,
        sessionId: '00000000-0000-4000-8000-000000000003',
      }),
    ).toMatchObject({
      baseUrl: 'https://proxy.test/v1',
      timeoutMs: 5_000,
      sessionId: '00000000-0000-4000-8000-000000000003',
    });
  });

  it('creates a session id for OpenCode Go', () => {
    const connection = resolveLlmConnection({
      provider: 'openai',
      apiKey: 'key',
      model: 'beam-contributor',
      baseUrl: 'https://opencode.ai/inference/go/v1',
    });

    expect(connection?.sessionId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
  });
});
