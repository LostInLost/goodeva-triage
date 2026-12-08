import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, getJson } from './client';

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
});

