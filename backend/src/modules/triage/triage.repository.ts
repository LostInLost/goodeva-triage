import { Inject, Injectable } from '@nestjs/common';
import { asc, eq } from 'drizzle-orm';
import type { DbHandle } from '../../database/client';
import { DB } from '../../database/database.module';
import type { IncomingMessageRow } from '../../database/repositories/incoming-messages.repository';
import { and, inArray } from 'drizzle-orm';
import {
  filterResults,
  incomingMessages,
  syncAttempts,
  triageResults,
} from '../../database/schema';
import type { SyncChannel } from '../integrations/sync-adapter';
import type { TriageOutput } from './triage.schema';
import type { FilterKind } from './filter/filter-provider';

export interface SaveTriageInput {
  messageRowId: string;
  output: TriageOutput;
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

  async saveResult(input: SaveTriageInput): Promise<void> {
    await this.handle.db.transaction(async (tx) => {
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

      await tx
        .update(incomingMessages)
        .set({ status: 'triaged', updatedAt: new Date() })
        .where(eq(incomingMessages.id, input.messageRowId));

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
    });
  }

  async markFailed(messageRowId: string): Promise<void> {
    await this.handle.db
      .update(incomingMessages)
      .set({ status: 'failed', updatedAt: new Date() })
      .where(eq(incomingMessages.id, messageRowId));
  }

  async saveFilterResult(input: SaveFilterInput): Promise<void> {
    const now = new Date();

    await this.handle.db.transaction(async (tx) => {
      await tx.insert(filterResults).values({
        messageId: input.messageRowId,
        decision: input.decision,
        kind: input.kind,
        confidence: input.confidence,
        model: input.model,
        rawResponse: input.rawResponse,
        latencyMs: input.latencyMs,
        error: input.error,
      });

      if (input.decision === 'skip') {
        await tx
          .update(incomingMessages)
          .set({ status: 'filtered', updatedAt: now })
          .where(eq(incomingMessages.id, input.messageRowId));
      }
    });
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
