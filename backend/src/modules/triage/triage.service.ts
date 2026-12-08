import { Inject, Injectable } from '@nestjs/common';
import { classifyMessage } from './triage.fallback';
import { parseTriageOutput } from './triage.parser';
import type { TriageOutput } from './triage.schema';
import { TriageRepository } from './triage.repository';
import {
  LLM_PROVIDER,
  type LlmCompletion,
  type LlmProvider,
} from './llm/llm-provider';
import type { SyncChannel } from '../integrations/sync-adapter';

@Injectable()
export class TriageService {
  constructor(
    private readonly repository: TriageRepository,
    @Inject(LLM_PROVIDER) private readonly provider: LlmProvider,
  ) {}

  /** Claims and triages one pending message. Returns false when the queue is empty. */
  async processNext(): Promise<boolean> {
    const message = await this.repository.claimNext();

    if (!message) {
      return false;
    }

    try {
      await this.triage(message.id, message.messageText);
    } catch (error) {
      await this.repository.markFailed(message.id);
      throw error;
    }

    return true;
  }

  private async triage(messageRowId: string, text: string): Promise<void> {
    const startedAt = Date.now();
    let completion: LlmCompletion | null = null;
    let rawResponse: string | null = null;
    let output: TriageOutput | null = null;

    try {
      completion = await this.provider.complete({ text });
      rawResponse = completion.text;
      output = this.tryParse(rawResponse);

      if (!output) {
        completion = await this.provider.complete({
          text,
          previousInvalidOutput: rawResponse,
        });
        rawResponse = completion.text;
        output = this.tryParse(rawResponse);
      }
    } catch {
      output = null;
    }

    const source = output ? 'llm' : 'fallback';
    const result = output ?? classifyMessage(text);
    const channels: SyncChannel[] =
      result.urgency === 'high' || result.urgency === 'critical'
        ? ['notion', 'whatsapp']
        : [];

    await this.repository.saveResult({
      messageRowId,
      output: result,
      source,
      rawResponse,
      model: completion?.model ?? null,
      latencyMs: Date.now() - startedAt,
      channels,
    });
  }

  private tryParse(raw: string): TriageOutput | null {
    const parsed = parseTriageOutput(raw);
    return parsed.success ? parsed.data : null;
  }
}
