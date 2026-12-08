import { describe, expect, it } from 'bun:test';
import { createLlmProvider } from './llm-provider.factory';
import { MockLlmProvider } from './mock-llm.provider';
import { OpenAiCompatibleProvider } from './openai-compatible.provider';

const quietLogger = { warn: () => undefined };

describe('createLlmProvider', () => {
  it('uses the mock provider by default', () => {
    expect(createLlmProvider({ provider: 'mock' }, quietLogger)).toBeInstanceOf(MockLlmProvider);
  });

  it('wires the OpenAI-compatible provider with the provider default base URL', () => {
    const provider = createLlmProvider(
      { provider: 'openai', apiKey: 'key', model: 'gpt-test' },
      quietLogger,
    );

    expect(provider).toBeInstanceOf(OpenAiCompatibleProvider);
    expect(provider.name).toBe('openai');
    expect((provider as OpenAiCompatibleProvider).baseUrl).toBe('https://api.openai.com/v1');
  });

  it('honours an explicit base URL', () => {
    const provider = createLlmProvider(
      {
        provider: 'openrouter',
        apiKey: 'key',
        model: 'model-x',
        baseUrl: 'https://proxy.test/v1/',
      },
      quietLogger,
    );

    expect((provider as OpenAiCompatibleProvider).baseUrl).toBe('https://proxy.test/v1');
  });

  it('falls back to the mock provider when the key or model is missing', () => {
    expect(
      createLlmProvider({ provider: 'openai', model: 'gpt-test' }, quietLogger),
    ).toBeInstanceOf(MockLlmProvider);
    expect(
      createLlmProvider({ provider: 'openai', apiKey: 'key' }, quietLogger),
    ).toBeInstanceOf(MockLlmProvider);
  });
});
