import { Inject, Injectable } from '@nestjs/common';
import { Clock } from '../../common/clock';
import {
  SYNC_ADAPTERS,
  type SyncAdapter,
} from '../integrations/sync-adapter';
import { SyncRepository } from './sync.repository';
import {
  backoffDelay,
  isDeadLetter,
  SYNC_POLICY,
  type SyncPolicy,
} from './sync.policy';

@Injectable()
export class SyncService {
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
      return true;
    }

    const adapter = this.adapters.find((item) => item.channel === claimed.channel);

    try {
      if (!adapter) {
        throw new Error(`no adapter configured for channel ${claimed.channel}`);
      }

      const result = await adapter.send(context);
      await this.repository.markSent(claimed.id, result.externalId, this.clock.now());
    } catch (error) {
      const lastError = (error as Error).message;
      const now = this.clock.now();

      if (isDeadLetter(claimed.attempts, this.policy.maxAttempts)) {
        await this.repository.markDead(claimed.id, { lastError, now });
      } else {
        const delay = backoffDelay(claimed.attempts, Math.random(), this.policy);
        await this.repository.markRetry(claimed.id, {
          lastError,
          nextRetryAt: new Date(now.getTime() + delay),
          now,
        });
      }
    }

    return true;
  }

  async reclaimStale(): Promise<number> {
    return this.repository.reclaimStale(this.clock.now(), this.policy.leaseMs);
  }
}

