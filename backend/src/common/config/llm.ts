import { randomUUID } from 'node:crypto';

export const DEFAULT_LLM_BASE_URLS: Record<string, string> = {
  openai: 'https://api.openai.com/v1',
  openrouter: 'https://openrouter.ai/api/v1',
  gemini: 'https://generativelanguage.googleapis.com/v1beta/openai',
};

export interface LlmConnectionInput {
  provider: string;
  apiKey?: string;
  model?: string;
  baseUrl?: string;
  timeoutMs?: number;
  sessionId?: string;
}

export interface LlmConnection {
  providerName: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  timeoutMs: number;
  sessionId?: string;
}

/**
 * Resolves the configured OpenAI-compatible provider once for every LLM caller
 * (triage classifier and channel writers). Returns null when the settings are
 * incomplete or the provider is unknown, so callers can fall back safely.
 */
export function resolveLlmConnection(input: LlmConnectionInput): LlmConnection | null {
  if (input.provider === 'mock') {
    return null;
  }

  const baseUrl = input.baseUrl ?? DEFAULT_LLM_BASE_URLS[input.provider];

  if (!input.apiKey || !input.model || !baseUrl) {
    return null;
  }

  return {
    providerName: input.provider,
    baseUrl,
    apiKey: input.apiKey,
    model: input.model,
    timeoutMs: input.timeoutMs ?? 20_000,
    // OpenCode Go inference rejects requests without a session header; other
    // OpenAI-compatible providers ignore it, so we only add it when relevant.
    sessionId: input.sessionId ?? (baseUrl.includes('opencode.ai') ? randomUUID() : undefined),
  };
}
