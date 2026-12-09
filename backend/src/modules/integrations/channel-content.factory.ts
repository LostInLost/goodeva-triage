import { Logger } from '@nestjs/common';
import { resolveLlmConnection } from '../../common/config/llm';
import { ChatCompletionsClient } from './chat-completions.client';
import {
  DeterministicChannelContentWriter,
  LlmChannelContentWriter,
  type ChannelContentWriter,
} from './channel-content.writer';

export interface ChannelContentSettings {
  provider: string;
  apiKey?: string;
  model?: string;
  baseUrl?: string;
  timeoutMs?: number;
  sessionId?: string;
  fetchImpl?: typeof fetch;
}

/**
 * Uses the configured OpenAI-compatible provider for channel personas, and the
 * deterministic templates when it is missing or incomplete.
 */
export function createChannelContentWriter(
  settings: ChannelContentSettings,
  logger: Pick<Logger, 'log' | 'warn'> = new Logger('ChannelContent'),
): ChannelContentWriter {
  const connection = resolveLlmConnection(settings);

  if (!connection) {
    if (settings.provider !== 'mock') {
      logger.warn(
        `LLM_PROVIDER=${settings.provider} needs LLM_API_KEY and LLM_MODEL for channel personas; using deterministic templates`,
      );
    }

    return new DeterministicChannelContentWriter();
  }

  return new LlmChannelContentWriter(
    new ChatCompletionsClient({ ...connection, fetchImpl: settings.fetchImpl }),
    new DeterministicChannelContentWriter(),
    logger,
  );
}
