import { describe, expect, it } from 'bun:test';
import { ChatCompletionsClient, normalizeLlmBaseUrl } from './chat-completions.client';

function jsonResponse(body: unknown): Response {
  return {
    ok: true,
    status: 200,
    json: async () => body,
    text: async () => JSON.stringify(body),
  } as unknown as Response;
}

function capturingFetch(): {
  fetchImpl: typeof fetch;
  calls: Array<{ url: string; headers: Record<string, string> }>;
} {
  const calls: Array<{ url: string; headers: Record<string, string> }> = [];
  const fetchImpl = (async (url: string, init: RequestInit) => {
    calls.push({ url, headers: (init.headers ?? {}) as Record<string, string> });
    return jsonResponse({ choices: [{ message: { content: 'ok' } }] });
  }) as unknown as typeof fetch;
  return { fetchImpl, calls };
}

const baseSettings = {
  apiKey: 'test-key',
  model: 'gpt-test',
  providerName: 'openai',
  timeoutMs: 1000,
};

describe('normalizeLlmBaseUrl', () => {
  it('trims repeated trailing slashes so the path is not doubled', () => {
    expect(normalizeLlmBaseUrl('https://llm.test/v1///')).toBe('https://llm.test/v1');
  });

  it('strips a pasted chat-completions endpoint instead of doubling it', () => {
    expect(normalizeLlmBaseUrl('https://llm.test/v1/chat/completions/')).toBe(
      'https://llm.test/v1',
    );
  });

  it('rejects a query string that the client cannot honour', () => {
    expect(() =>
      normalizeLlmBaseUrl('https://llm.test/openai/deployments/x?api-version=2024-01-01'),
    ).toThrow(/query string/);
  });

  it('rejects an empty base URL', () => {
    expect(() => normalizeLlmBaseUrl('   ')).toThrow(/empty/);
  });
});

describe('ChatCompletionsClient', () => {
  it('calls the standard path for a non-OpenCode provider without the session header', async () => {
    const { fetchImpl, calls } = capturingFetch();
    const client = new ChatCompletionsClient({
      ...baseSettings,
      baseUrl: 'https://llm.test/v1',
      fetchImpl,
    });

    await client.complete([{ role: 'user', content: 'halo' }]);

    expect(calls[0]?.url).toBe('https://llm.test/v1/chat/completions');
    expect(calls[0]?.headers.Authorization).toBe('Bearer test-key');
    expect(calls[0]?.headers['x-opencode-session']).toBeUndefined();
  });

  it('sends the session header only for OpenCode', async () => {
    const { fetchImpl, calls } = capturingFetch();
    const client = new ChatCompletionsClient({
      ...baseSettings,
      baseUrl: 'https://opencode.ai/inference/go/v1',
      sessionId: '00000000-0000-4000-8000-000000000003',
      fetchImpl,
    });

    await client.complete([{ role: 'user', content: 'halo' }]);

    expect(calls[0]?.url).toBe('https://opencode.ai/inference/go/v1/chat/completions');
    expect(calls[0]?.headers['x-opencode-session']).toBe(
      '00000000-0000-4000-8000-000000000003',
    );
  });
});
