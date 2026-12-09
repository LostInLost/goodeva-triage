import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { classifyMessage } from './triage.fallback';
import { parseTriageOutput } from './triage.parser';
import type { TriageOutput } from './triage.schema';
import { Clock } from '../../common/clock';
import { TriageRepository } from '../../database/repositories/triage.repository';
import type { IncomingMessageRow } from '../../database/repositories/incoming-messages.repository';
import { LLM_PROVIDER, type LlmCompletion, type LlmProvider } from './llm/llm-provider';
import type { SyncChannel } from '../integrations/sync-adapter';
import { TRIAGE_FILTER, type TriageFilter } from './filter/filter-provider';
import { gateDecision } from './filter/gate-policy';
import { applyInjectionGuard } from './triage.injection';

@Injectable()
export class TriageService {
  private readonly logger = new Logger(TriageService.name);

  constructor(
    private readonly repository: TriageRepository,
    @Inject(LLM_PROVIDER) private readonly provider: LlmProvider,
    @Optional()
    @Inject(TRIAGE_FILTER)
    private readonly filter: TriageFilter | null,
    private readonly clock: Clock,
  ) {}

  /** Claims and triages one pending message. Returns false when the queue is empty. */
  async processNext(): Promise<boolean> {
    const message = await this.repository.claimNext();

    if (!message) {
      return false;
    }

    try {
      const skipped = await this.applyFilter(message);
      if (skipped) {
        return true;
      }

      await this.triage(message.id, message.messageId, message.messageText);
    } catch (error) {
      await this.repository.markFailed(message.id);
      throw error;
    }

    return true;
  }

  /** Requeues `processing` rows whose worker died before writing a result. */
  async reclaimStale(leaseMs: number): Promise<number> {
    return this.repository.reclaimStale(this.clock.now(), leaseMs);
  }

  /**
   * Applies the opt-in pre-triage filter. Returns true when the message was skipped.
   *
   * A manual requeue bypasses the filter: the operator asked for triage, so the skip
   * decision stored earlier must not trap the message in the queue again.
   */
  private async applyFilter(message: IncomingMessageRow): Promise<boolean> {
    if (message.filterBypass) {
      if (this.filter) {
        this.logger.log(
          `triage filter bypassed message_id=${message.messageId} reason=manual-requeue`,
        );
      }

      return false;
    }

    if (!this.filter) {
      return false;
    }

    const startedAt = Date.now();

    try {
      const decision = await this.filter.review(message.messageText);

      const stored = await this.repository.saveFilterResult({
        messageRowId: message.id,
        decision: gateDecision(decision),
        kind: decision.kind,
        confidence: decision.needsTriageProbability,
        model: decision.model,
        rawResponse: decision.rawResponse,
        latencyMs: decision.latencyMs,
        error: null,
      });

      if (stored === 'skip') {
        this.logger.log(
          `message filtered message_id=${message.messageId} kind=${decision.kind} needs_triage_probability=${decision.needsTriageProbability}`,
        );
        return true;
      }

      return false;
    } catch (error) {
      // Fail open: a broken filter must never hide a customer message from triage.
      await this.repository.saveFilterResult({
        messageRowId: message.id,
        decision: 'triage',
        kind: 'other',
        confidence: null,
        model: null,
        rawResponse: null,
        latencyMs: Date.now() - startedAt,
        error: (error as Error).message,
      });

      return false;
    }
  }

  private async triage(messageRowId: string, messageId: string, text: string): Promise<void> {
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
    } catch (error) {
      this.logger.warn(
        `LLM provider failed for message ${messageRowId}: ${(error as Error).message}`,
      );
      output = null;
    }

    const source = output ? 'llm' : 'fallback';
    const guarded = applyInjectionGuard(text, output ?? classifyMessage(text));
    const result = guarded.output;

    if (guarded.downgraded) {
      this.logger.warn(
        `prompt injection downgraded message_id=${messageId} source=${source} model_urgency=${output?.urgency ?? 'fallback'}`,
      );
    }

    const channels: SyncChannel[] =
      result.urgency === 'high' || result.urgency === 'critical' ? ['notion', 'whatsapp'] : [];

    const saved = await this.repository.saveResult({
      messageRowId,
      output: result,
      source,
      rawResponse,
      model: completion?.model ?? null,
      latencyMs: Date.now() - startedAt,
      channels,
    });

    if (!saved) {
      this.logger.warn(`message triage discarded message_id=${messageId} reason=claim-reclaimed`);
      return;
    }

    this.logger.log(
      `message triaged message_id=${messageId} urgency=${result.urgency} source=${source} sync_channels=${channels.length > 0 ? channels.join(',') : '-'}`,
    );
  }

  private tryParse(raw: string): TriageOutput | null {
    const parsed = parseTriageOutput(raw);
    return parsed.success ? parsed.data : null;
  }
}
