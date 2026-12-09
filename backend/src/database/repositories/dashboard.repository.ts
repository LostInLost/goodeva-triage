import { Inject, Injectable } from '@nestjs/common';
import { and, count, desc, eq, inArray } from 'drizzle-orm';
import type { DbHandle } from '../client';
import { DB } from '../database.module';
import {
  auditLog,
  filterResults,
  incomingMessages,
  syncAttempts,
  triageResults,
  type MessageStatus,
  type SyncChannel,
  type SyncStatus,
  type TriageCategory,
  type TriageUrgency,
} from '../schema';

export interface FeedQuery {
  status?: MessageStatus;
  category?: TriageCategory;
  urgency?: TriageUrgency;
  limit: number;
  offset: number;
}

export interface FeedRow {
  id: string;
  messageId: string;
  customerName: string;
  messageText: string;
  receivedAt: Date;
  status: MessageStatus;
  category: string | null;
  sentiment: string | null;
  urgency: string | null;
  summary: string | null;
  source: string | null;
  filterDecision: string | null;
  filterKind: string | null;
  filterConfidence: number | null;
  filterModel: string | null;
  filterError: string | null;
}

export interface SyncRow {
  messageId: string;
  channel: SyncChannel;
  status: SyncStatus;
  attempts: number;
  lastError: string | null;
  externalId: string | null;
  response: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
  nextRetryAt: Date;
}

@Injectable()
export class DashboardRepository {
  constructor(@Inject(DB) private readonly handle: DbHandle) {}

  async metrics() {
    const db = this.handle.db;

    const messageRows = await db
      .select({ status: incomingMessages.status, total: count() })
      .from(incomingMessages)
      .groupBy(incomingMessages.status);

    const categoryRows = await db
      .select({ category: triageResults.category, total: count() })
      .from(triageResults)
      .groupBy(triageResults.category);

    const urgencyRows = await db
      .select({ urgency: triageResults.urgency, total: count() })
      .from(triageResults)
      .groupBy(triageResults.urgency);

    const syncRows = await db
      .select({ status: syncAttempts.status, total: count() })
      .from(syncAttempts)
      .groupBy(syncAttempts.status);

    return { messageRows, categoryRows, urgencyRows, syncRows };
  }

  async feed(query: FeedQuery): Promise<{ rows: FeedRow[]; total: number }> {
    const db = this.handle.db;
    const conditions = [
      query.status ? eq(incomingMessages.status, query.status) : undefined,
      query.category ? eq(triageResults.category, query.category) : undefined,
      query.urgency ? eq(triageResults.urgency, query.urgency) : undefined,
    ].filter((value) => value !== undefined);

    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const rows = await db
      .select({
        id: incomingMessages.id,
        messageId: incomingMessages.messageId,
        customerName: incomingMessages.customerName,
        messageText: incomingMessages.messageText,
        receivedAt: incomingMessages.receivedAt,
        status: incomingMessages.status,
        category: triageResults.category,
        sentiment: triageResults.sentiment,
        urgency: triageResults.urgency,
        summary: triageResults.summary,
        source: triageResults.source,
        filterDecision: filterResults.decision,
        filterKind: filterResults.kind,
        filterConfidence: filterResults.confidence,
        filterModel: filterResults.model,
        filterError: filterResults.error,
      })
      .from(incomingMessages)
      .leftJoin(triageResults, eq(triageResults.messageId, incomingMessages.id))
      .leftJoin(filterResults, eq(filterResults.messageId, incomingMessages.id))
      .where(where)
      .orderBy(desc(incomingMessages.receivedAt))
      .limit(query.limit)
      .offset(query.offset);

    const [totals] = await db
      .select({ total: count() })
      .from(incomingMessages)
      .leftJoin(triageResults, eq(triageResults.messageId, incomingMessages.id))
      .where(where);

    return { rows, total: Number(totals?.total ?? 0) };
  }

  async syncsFor(messageRowIds: string[]): Promise<SyncRow[]> {
    if (messageRowIds.length === 0) {
      return [];
    }

    return this.handle.db
      .select({
        messageId: syncAttempts.messageId,
        channel: syncAttempts.channel,
        status: syncAttempts.status,
        attempts: syncAttempts.attempts,
        lastError: syncAttempts.lastError,
        externalId: syncAttempts.externalId,
        response: syncAttempts.response,
        createdAt: syncAttempts.createdAt,
        updatedAt: syncAttempts.updatedAt,
        nextRetryAt: syncAttempts.nextRetryAt,
      })
      .from(syncAttempts)
      .where(inArray(syncAttempts.messageId, messageRowIds));
  }

  async findTriageByMessage(messageRowId: string) {
    const [row] = await this.handle.db
      .select({
        id: triageResults.id,
        messageId: triageResults.messageId,
        category: triageResults.category,
        sentiment: triageResults.sentiment,
        urgency: triageResults.urgency,
        summary: triageResults.summary,
        source: triageResults.source,
      })
      .from(triageResults)
      .where(eq(triageResults.messageId, messageRowId))
      .limit(1);

    return row ?? null;
  }

  async updateCategory(triageId: string, category: TriageCategory) {
    const [row] = await this.handle.db
      .update(triageResults)
      .set({ category, source: 'manual' })
      .where(eq(triageResults.id, triageId))
      .returning();

    return row;
  }

  async appendAudit(values: {
    actor: string;
    action: string;
    entityType: string;
    entityId: string;
    before: Record<string, unknown>;
    after: Record<string, unknown>;
  }): Promise<void> {
    await this.handle.db.insert(auditLog).values(values);
  }

  async findSync(messageRowId: string, channel: SyncChannel) {
    const [row] = await this.handle.db
      .select()
      .from(syncAttempts)
      .where(and(eq(syncAttempts.messageId, messageRowId), eq(syncAttempts.channel, channel)))
      .limit(1);

    return row ?? null;
  }

  async retrySync(syncId: string, now: Date) {
    const [row] = await this.handle.db
      .update(syncAttempts)
      .set({
        status: 'pending',
        attempts: 0,
        lastError: null,
        leasedAt: null,
        nextRetryAt: now,
        updatedAt: now,
      })
      .where(eq(syncAttempts.id, syncId))
      .returning();

    return row;
  }

  async findMessage(messageRowId: string) {
    const [row] = await this.handle.db
      .select({ id: incomingMessages.id, status: incomingMessages.status })
      .from(incomingMessages)
      .where(eq(incomingMessages.id, messageRowId))
      .limit(1);

    return row ?? null;
  }

  async requeueForTriage(messageRowId: string, now: Date): Promise<boolean> {
    const updated = await this.handle.db
      .update(incomingMessages)
      .set({ status: 'received', filterBypass: true, updatedAt: now })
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
