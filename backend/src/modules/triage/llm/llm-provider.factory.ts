import { Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { LlmProvider } from './llm-provider';
import { MockLlmProvider } from './mock-llm.provider';
import { OpenAiCompatibleProvider } from './openai-compatible.provider';

const DEFAULT_BASE_URLS: Record<string, string> = {
  openai: 'https://api.openai.com/v1',
  openrouter: 'https://openrouter.ai/api/v1',
  gemini: 'https://generativelanguage.googleapis.com/v1beta/openai',
};

export interface LlmProviderSettings {
  provider: string;
  apiKey?: string;
  model?: string;
  baseUrl?: string;
  timeoutMs?: number;
  sessionId?: string;
  fetchImpl?: typeof fetch;
}

/**
 * Resolves the configured provider. Anything incomplete falls back to the mock so a
 * missing key never stops the worker from booting.
 */
export function createLlmProvider(
  settings: LlmProviderSettings,
  logger: Pick<Logger, 'warn'> = new Logger('LlmProvider'),
): LlmProvider {
  if (settings.provider === 'mock') {
    return new MockLlmProvider();
  }

  const baseUrl = settings.baseUrl ?? DEFAULT_BASE_URLS[settings.provider];

  if (!settings.apiKey || !settings.model || !baseUrl) {
    logger.warn(
      `LLM_PROVIDER=${settings.provider} needs LLM_API_KEY, LLM_MODEL, and a known base URL; using the mock provider`,
    );
    return new MockLlmProvider();
  }

  return new OpenAiCompatibleProvider({
    baseUrl,
    apiKey: settings.apiKey,
    model: settings.model,
    providerName: settings.provider,
    timeoutMs: settings.timeoutMs ?? 20_000,
    // OpenCode Go inference rejects requests without a session header; other
    // OpenAI-compatible providers ignore it, so we only add it when relevant.
    sessionId:
      settings.sessionId ?? (baseUrl.includes('opencode.ai') ? randomUUID() : undefined),
    fetchImpl: settings.fetchImpl,
  });
}
