import { Inject, Injectable } from '@nestjs/common';
import { asc, eq, lt } from 'drizzle-orm';
import type { DbHandle } from '../client';
import { DB } from '../database.module';
import type { IncomingMessageRow } from './incoming-messages.repository';
import { and, inArray } from 'drizzle-orm';
import {
  filterResults,
  incomingMessages,
  syncAttempts,
  triageResults,
  type FilterKind,
  type SyncChannel,
  type TriageCategory,
  type TriageSentiment,
  type TriageUrgency,
} from '../schema';

export interface SaveTriageInput {
  messageRowId: string;
  output: {
    category: TriageCategory;
    sentiment: TriageSentiment;
    urgency: TriageUrgency;
    summary: string;
  };
  source: 'llm' | 'fallback';
  rawResponse: string | null;
  model: string | null;
  latencyMs: number;
  channels: SyncChannel[];
}

export interface SaveFilterInput {
  messageRowId: string;
  decision: 'triage' | 'skip';
  kind: FilterKind;
  confidence: number | null;
  model: string | null;
  rawResponse: string | null;
  latencyMs: number | null;
  error: string | null;
}

@Injectable()
export class TriageRepository {
  constructor(@Inject(DB) private readonly handle: DbHandle) {}

  async claimNext(): Promise<IncomingMessageRow | null> {
    return this.handle.db.transaction(async (tx) => {
      const [message] = await tx
        .select()
        .from(incomingMessages)
        .where(eq(incomingMessages.status, 'received'))
        .orderBy(asc(incomingMessages.receivedAt))
        .limit(1)
        .for('update', { skipLocked: true });

      if (!message) {
        return null;
      }

      await tx
        .update(incomingMessages)
        .set({ status: 'processing', updatedAt: new Date() })
        .where(eq(incomingMessages.id, message.id));

      return message;
    });
  }

  /**
   * Persists the triage result only while this worker still owns the claim. A sweep
   * that reclaimed a stale `processing` row sets it back to `received`, so the guarded
   * update matches nothing and the transaction writes no result.
   */
  async saveResult(input: SaveTriageInput): Promise<boolean> {
    return this.handle.db.transaction(async (tx) => {
      const claimed = await tx
        .update(incomingMessages)
        .set({ status: 'triaged', updatedAt: new Date() })
        .where(
          and(
            eq(incomingMessages.id, input.messageRowId),
            eq(incomingMessages.status, 'processing'),
          ),
        )
        .returning({ id: incomingMessages.id });

      if (claimed.length === 0) {
        return false;
      }

      await tx.insert(triageResults).values({
        messageId: input.messageRowId,
        category: input.output.category,
        sentiment: input.output.sentiment,
        urgency: input.output.urgency,
        summary: input.output.summary,
        source: input.source,
        rawResponse: input.rawResponse,
        model: input.model,
        latencyMs: input.latencyMs,
      });

      if (input.channels.length > 0) {
        await tx
          .insert(syncAttempts)
          .values(
            input.channels.map((channel) => ({
              messageId: input.messageRowId,
              channel,
            })),
          )
          .onConflictDoNothing();
      }

      return true;
    });
  }

  async markFailed(messageRowId: string): Promise<void> {
    await this.handle.db
      .update(incomingMessages)
      .set({ status: 'failed', updatedAt: new Date() })
      .where(eq(incomingMessages.id, messageRowId));
  }

  /**
   * Writes the pre-triage decision once per message. When a reclaimed claim runs the
   * filter again, the first decision wins so the stored row and the message status stay
   * consistent, and the effective decision is returned instead of the new one.
   */
  async saveFilterResult(input: SaveFilterInput): Promise<'triage' | 'skip'> {
    const now = new Date();

    return this.handle.db.transaction(async (tx) => {
      const inserted = await tx
        .insert(filterResults)
        .values({
          messageId: input.messageRowId,
          decision: input.decision,
          kind: input.kind,
          confidence: input.confidence,
          model: input.model,
          rawResponse: input.rawResponse,
          latencyMs: input.latencyMs,
          error: input.error,
        })
        .onConflictDoNothing()
        .returning({ id: filterResults.id });

      if (inserted.length === 0) {
        const [existing] = await tx
          .select({ decision: filterResults.decision })
          .from(filterResults)
          .where(eq(filterResults.messageId, input.messageRowId))
          .limit(1);

        return existing?.decision ?? input.decision;
      }

      if (input.decision === 'skip') {
        await tx
          .update(incomingMessages)
          .set({ status: 'filtered', updatedAt: now })
          .where(eq(incomingMessages.id, input.messageRowId));
      }

      return input.decision;
    });
  }

  /** Returns stale `processing` rows to the queue so a crashed worker loses no message. */
  async reclaimStale(now: Date, leaseMs: number): Promise<number> {
    const cutoff = new Date(now.getTime() - leaseMs * 2);

    const result = await this.handle.db
      .update(incomingMessages)
      .set({ status: 'received', updatedAt: now })
      .where(and(eq(incomingMessages.status, 'processing'), lt(incomingMessages.updatedAt, cutoff)))
      .returning({ id: incomingMessages.id });

    return result.length;
  }

  async requeueForTriage(messageRowId: string): Promise<boolean> {
    const updated = await this.handle.db
      .update(incomingMessages)
      .set({ status: 'received', updatedAt: new Date() })
      .where(
        and(
          eq(incomingMessages.id, messageRowId),
          inArray(incomingMessages.status, ['filtered', 'failed']),
        ),
      )
      .returning({ id: incomingMessages.id });

    return updated.length > 0;
  }
}
