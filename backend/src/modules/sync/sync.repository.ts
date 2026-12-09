import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, isNotNull, lt, lte, or } from 'drizzle-orm';
import type { DbHandle } from '../../database/client';
import { DB } from '../../database/database.module';
import {
  incomingMessages,
  syncAttempts,
  triageResults,
} from '../../database/schema';
import type { SyncChannel, SyncResponse } from '../integrations/sync-adapter';

export interface ClaimedSync {
  id: string;
  messageRowId: string;
  channel: SyncChannel;
  attempts: number;
}

export interface SyncContext {
  messageRowId: string;
  messageId: string;
  senderPhone: string;
  customerName: string;
  messageText: string;
  category: string;
  urgency: string;
  summary: string;
}

@Injectable()
export class SyncRepository {
  constructor(@Inject(DB) private readonly handle: DbHandle) {}

  async claimDue(now: Date): Promise<ClaimedSync | null> {
    return this.handle.db.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(syncAttempts)
        .where(
          or(
            eq(syncAttempts.status, 'pending'),
            and(eq(syncAttempts.status, 'failed'), lte(syncAttempts.nextRetryAt, now)),
          ),
        )
        .orderBy(asc(syncAttempts.nextRetryAt))
        .limit(1)
        .for('update', { skipLocked: true });

      if (!row) {
        return null;
      }

      const attempts = row.attempts + 1;

      await tx
        .update(syncAttempts)
        .set({ status: 'sending', leasedAt: now, attempts, updatedAt: now })
        .where(eq(syncAttempts.id, row.id));

      return {
        id: row.id,
        messageRowId: row.messageId,
        channel: row.channel,
        attempts,
      };
    });
  }

  async loadContext(messageRowId: string): Promise<SyncContext | null> {
    const [row] = await this.handle.db
      .select({
        messageRowId: incomingMessages.id,
        messageId: incomingMessages.messageId,
        senderPhone: incomingMessages.senderPhone,
        customerName: incomingMessages.customerName,
        messageText: incomingMessages.messageText,
        category: triageResults.category,
        urgency: triageResults.urgency,
        summary: triageResults.summary,
      })
      .from(incomingMessages)
      .innerJoin(triageResults, eq(triageResults.messageId, incomingMessages.id))
      .where(eq(incomingMessages.id, messageRowId))
      .limit(1);

    return row ?? null;
  }

  async markSent(
    id: string,
    params: { externalId: string; response: SyncResponse; now: Date },
  ): Promise<void> {
    await this.handle.db
      .update(syncAttempts)
      .set({
        status: 'sent',
        externalId: params.externalId,
        response: params.response,
        lastError: null,
        leasedAt: null,
        updatedAt: params.now,
      })
      .where(eq(syncAttempts.id, id));
  }

  async markRetry(
    id: string,
    params: { lastError: string; nextRetryAt: Date; now: Date },
  ): Promise<void> {
    await this.handle.db
      .update(syncAttempts)
      .set({
        status: 'failed',
        lastError: params.lastError,
        nextRetryAt: params.nextRetryAt,
        leasedAt: null,
        updatedAt: params.now,
      })
      .where(eq(syncAttempts.id, id));
  }

  async markDead(
    id: string,
    params: { lastError: string; now: Date },
  ): Promise<void> {
    await this.handle.db
      .update(syncAttempts)
      .set({
        status: 'dead',
        lastError: params.lastError,
        leasedAt: null,
        nextRetryAt: params.now,
        updatedAt: params.now,
      })
      .where(eq(syncAttempts.id, id));
  }

  async reclaimStale(now: Date, leaseMs: number): Promise<number> {
    const cutoff = new Date(now.getTime() - leaseMs * 2);

    const result = await this.handle.db
      .update(syncAttempts)
      .set({
        status: 'pending',
        leasedAt: null,
        lastError: 'lease expired before completion',
        updatedAt: now,
      })
      .where(
        and(
          eq(syncAttempts.status, 'sending'),
          isNotNull(syncAttempts.leasedAt),
          lt(syncAttempts.leasedAt, cutoff),
        ),
      )
      .returning({ id: syncAttempts.id });

    return result.length;
  }
}
