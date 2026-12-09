import { Logger } from '@nestjs/common';
import { resolveLlmConnection } from '../../../common/config/llm';
import type { LlmProvider } from './llm-provider';
import { MockLlmProvider } from './mock-llm.provider';
import { OpenAiCompatibleProvider } from './openai-compatible.provider';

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

  const connection = resolveLlmConnection(settings);

  if (!connection) {
    logger.warn(
      `LLM_PROVIDER=${settings.provider} needs LLM_API_KEY, LLM_MODEL, and a known base URL; using the mock provider`,
    );
    return new MockLlmProvider();
  }

  return new OpenAiCompatibleProvider({
    ...connection,
    fetchImpl: settings.fetchImpl,
  });
}
