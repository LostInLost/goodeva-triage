import { Inject, Injectable, Logger } from '@nestjs/common';
import { Clock } from '../../common/clock';
import { maskPhone } from '../../common/mask';
import {
  SYNC_ADAPTERS,
  type SyncAdapter,
} from '../integrations/sync-adapter';
import { SyncRepository } from '../../database/repositories/sync.repository';
import {
  backoffDelay,
  isDeadLetter,
  SYNC_POLICY,
  type SyncPolicy,
} from './sync.policy';

@Injectable()
export class SyncService {
  private readonly logger = new Logger(SyncService.name);

  constructor(
    private readonly repository: SyncRepository,
    @Inject(SYNC_ADAPTERS) private readonly adapters: SyncAdapter[],
    @Inject(SYNC_POLICY) private readonly policy: SyncPolicy,
    private readonly clock: Clock,
  ) {}

  /** Claims and delivers one due sync row. Returns false when nothing is due. */
  async processNext(): Promise<boolean> {
    const claimed = await this.repository.claimDue(this.clock.now());

    if (!claimed) {
      return false;
    }

    const context = await this.repository.loadContext(claimed.messageRowId);

    if (!context) {
      await this.repository.markDead(claimed.id, {
        lastError: 'triage result is missing for this message',
        now: this.clock.now(),
      });
      this.logger.warn(
        `sync dead channel=${claimed.channel} message_row_id=${claimed.messageRowId} reason=missing-triage-context`,
      );
      return true;
    }

    const adapter = this.adapters.find((item) => item.channel === claimed.channel);

    try {
      if (!adapter) {
        throw new Error(`no adapter configured for channel ${claimed.channel}`);
      }

      const startedAt = Date.now();
      const result = await adapter.send(context);
      const durationMs = Date.now() - startedAt;
      await this.repository.markSent(claimed.id, {
        externalId: result.externalId,
        response: result.response,
        now: this.clock.now(),
      });

      const recipient =
        claimed.channel === 'whatsapp' ? ` to=${maskPhone(context.senderPhone)}` : '';
      this.logger.log(
        `sync sent channel=${claimed.channel} message_id=${context.messageId} external_id=${result.externalId} duration_ms=${durationMs}${recipient}`,
      );
    } catch (error) {
      const lastError = (error as Error).message;
      const now = this.clock.now();
      const detail = `channel=${claimed.channel} message_id=${context.messageId} attempts=${claimed.attempts} error="${lastError.replace(/\s+/g, ' ').slice(0, 200)}"`;

      if (isDeadLetter(claimed.attempts, this.policy.maxAttempts)) {
        await this.repository.markDead(claimed.id, { lastError, now });
        this.logger.error(`sync dead ${detail}`);
      } else {
        const delay = backoffDelay(claimed.attempts, Math.random(), this.policy);
        const nextRetryAt = new Date(now.getTime() + delay);
        await this.repository.markRetry(claimed.id, {
          lastError,
          nextRetryAt,
          now,
        });
        this.logger.warn(`sync failed ${detail} next_retry_at=${nextRetryAt.toISOString()}`);
      }
    }

    return true;
  }

  async reclaimStale(): Promise<number> {
    return this.repository.reclaimStale(this.clock.now(), this.policy.leaseMs);
  }
}
