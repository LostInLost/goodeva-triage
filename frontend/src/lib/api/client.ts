export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type Method = 'GET' | 'POST' | 'PATCH';

interface RequestOptions {
  method?: Method;
  body?: unknown;
}

async function request<T>(path: string, options: RequestOptions, timeoutMs: number): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(path, {
      method: options.method ?? 'GET',
      cache: 'no-store',
      signal: controller.signal,
      ...(options.body === undefined
        ? {}
        : {
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(options.body),
          }),
    });

    if (!response.ok) {
      const body = await response.text();
      throw new ApiError(response.status, body || response.statusText);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export function getJson<T>(path: string, timeoutMs = 5000): Promise<T> {
  return request<T>(path, {}, timeoutMs);
}

export function sendJson<T>(
  path: string,
  method: Exclude<Method, 'GET'>,
  body?: unknown,
  timeoutMs = 5000,
): Promise<T> {
  return request<T>(path, { method, body }, timeoutMs);
}
