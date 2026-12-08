import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, getJson, sendJson } from './client';

describe('getJson', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns parsed JSON for a 200 response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ status: 'ok', db: 'up' }),
      } as unknown as Response),
    );

    await expect(getJson<{ status: string }>('/api/health')).resolves.toMatchObject({
      status: 'ok',
    });
  });

  it('throws ApiError with the response status when the request fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 503,
        statusText: 'Service Unavailable',
        text: async () => 'degraded',
      } as unknown as Response),
    );

    await expect(getJson('/api/health')).rejects.toBeInstanceOf(ApiError);
  });

  it('sends a PATCH request with a JSON body', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ok: true }),
    } as unknown as Response);
    vi.stubGlobal('fetch', fetchMock);

    await sendJson('/api/dashboard/incidents/1/triage', 'PATCH', { category: 'bug' });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init).toMatchObject({
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
    });
    expect(init.body).toBe(JSON.stringify({ category: 'bug' }));
  });
});
