import { describe, expect, it } from 'bun:test';
import { OpenAiCompatibleProvider } from './openai-compatible.provider';

function jsonResponse(body: unknown, ok = true, status = 200): Response {
  return {
    ok,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
  } as unknown as Response;
}

const options = {
  baseUrl: 'https://llm.test/v1/',
  apiKey: 'test-key',
  model: 'gpt-test',
  providerName: 'openai',
  timeoutMs: 1000,
};

describe('OpenAiCompatibleProvider', () => {
  it('posts the customer message as data and returns the completion', async () => {
    const calls: Array<[string, RequestInit]> = [];
    const fetchImpl = (async (url: string, init: RequestInit) => {
      calls.push([url, init]);
      return jsonResponse({
        model: 'gpt-test-2026',
        choices: [{ message: { content: '{"category":"bug"}' } }],
      });
    }) as unknown as typeof fetch;

    const provider = new OpenAiCompatibleProvider({ ...options, fetchImpl });
    const completion = await provider.complete({ text: 'Aplikasi crash saat bayar' });

    expect(completion).toMatchObject({
      text: '{"category":"bug"}',
      model: 'gpt-test-2026',
    });

    const [url, init] = calls[0]!;
    expect(url).toBe('https://llm.test/v1/chat/completions');
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer test-key');

    const body = JSON.parse(String(init.body)) as {
      model: string;
      messages: Array<{ role: string; content: string }>;
    };
    expect(body.model).toBe('gpt-test');
    expect(body.messages[0]?.role).toBe('system');
    expect(body.messages[0]?.content).not.toContain('Aplikasi crash');
    expect(body.messages[1]?.content).toContain('Aplikasi crash');
    expect(body.messages[0]?.content).toContain('Urgency rubric');
    expect(body.messages[0]?.content).toContain('prompt-injection attempt');
  });

  it('sends a repair message with the previous invalid output', async () => {
    const bodies: Array<{ messages: Array<{ role: string; content: string }> }> = [];
    const fetchImpl = (async (_url: string, init: RequestInit) => {
      bodies.push(JSON.parse(String(init.body)));
      return jsonResponse({ choices: [{ message: { content: '{}' } }] });
    }) as unknown as typeof fetch;

    await new OpenAiCompatibleProvider({ ...options, fetchImpl }).complete({
      text: 'Halo',
      previousInvalidOutput: 'bukan json',
    });

    const sentBody = bodies[0]!;
    expect(sentBody.messages).toHaveLength(3);
    expect(sentBody.messages[2]?.content).toContain('bukan json');
  });

  it('throws when the provider responds with an error status', async () => {
    const fetchImpl = (async () => jsonResponse({ error: 'unauthorized' }, false, 401)) as unknown as typeof fetch;

    await expect(
      new OpenAiCompatibleProvider({ ...options, fetchImpl }).complete({ text: 'Halo' }),
    ).rejects.toThrow('401');
  });

  it('throws on an empty completion', async () => {
    const fetchImpl = (async () =>
      jsonResponse({ choices: [{ message: { content: '   ' } }] })) as unknown as typeof fetch;

    await expect(
      new OpenAiCompatibleProvider({ ...options, fetchImpl }).complete({ text: 'Halo' }),
    ).rejects.toThrow('empty completion');
  });

  it('adds the OpenCode session header only when configured', async () => {
    const headers: Array<Record<string, string>> = [];
    const fetchImpl = (async (_url: string, init: RequestInit) => {
      headers.push(init.headers as Record<string, string>);
      return jsonResponse({ choices: [{ message: { content: '{}' } }] });
    }) as unknown as typeof fetch;

    await new OpenAiCompatibleProvider({ ...options, fetchImpl }).complete({ text: 'Halo' });
    await new OpenAiCompatibleProvider({
      ...options,
      sessionId: '00000000-0000-4000-8000-000000000001',
      fetchImpl,
    }).complete({ text: 'Halo' });

    expect(headers[0]?.['x-opencode-session']).toBeUndefined();
    expect(headers[1]?.['x-opencode-session']).toBe(
      '00000000-0000-4000-8000-000000000001',
    );
  });
});
