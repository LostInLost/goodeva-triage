import { describe, expect, it } from 'bun:test';
import { JevFilter } from './jev.filter';

function jsonResponse(body: unknown, ok = true, status = 200): Response {
  return { ok, status, json: async () => body } as unknown as Response;
}

const options = {
  baseUrl: 'https://example.test/systemone',
  model: 'jev-1.14',
  apiKey: 'test-key',
  sessionId: '00000000-0000-4000-8000-000000000000',
  timeoutMs: 1000,
};

describe('JevFilter', () => {
  it('maps needs_triage and kind from the decision answers', async () => {
    const calls: Array<[string, RequestInit]> = [];
    const fetchImpl = (async (url: string, init: RequestInit) => {
      calls.push([url, init]);
      return jsonResponse({
        answers: {
          needs_triage: { noul: 0.93 },
          message_kind: { choice: 'complaint' },
        },
      });
    }) as unknown as typeof fetch;

    const filter = new JevFilter({ ...options, fetchImpl });
    const decision = await filter.review('Aplikasi crash saat bayar');

    expect(decision).toMatchObject({
      needsTriage: true,
      kind: 'complaint',
      confidence: 0.93,
      model: 'jev-1.14',
    });

    const [url, init] = calls[0]!;
    expect(url).toBe(options.baseUrl);
    const headers = init.headers as Record<string, string>;
    expect(headers['x-opencode-session']).toBe(options.sessionId);
    expect(JSON.parse(String(init.body))).toMatchObject({
      model: 'jev-1.14',
      state: 'Aplikasi crash saat bayar',
    });
  });

  it('marks the message as skippable below the probability threshold', async () => {
    const fetchImpl = (async () =>
      jsonResponse({
        answers: { needs_triage: { noul: 0.2 }, message_kind: { choice: 'praise' } },
      })) as unknown as typeof fetch;

    const decision = await new JevFilter({ ...options, fetchImpl }).review('Terima kasih!');

    expect(decision).toMatchObject({ needsTriage: false, kind: 'praise' });
  });

  it('maps an unknown kind to other', async () => {
    const fetchImpl = (async () =>
      jsonResponse({
        answers: { needs_triage: { noul: 0.8 }, message_kind: { choice: 'unknown' } },
      })) as unknown as typeof fetch;

    const decision = await new JevFilter({ ...options, fetchImpl }).review('Halo');

    expect(decision.kind).toBe('other');
  });

  it('throws when the service responds with an error status', async () => {
    const fetchImpl = (async () => jsonResponse({}, false, 402)) as unknown as typeof fetch;

    await expect(new JevFilter({ ...options, fetchImpl }).review('Halo')).rejects.toThrow('402');
  });
});
