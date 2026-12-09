import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Clock } from '../../common/clock';
import { DashboardRepository } from '../../database/repositories/dashboard.repository';
import type { IncidentQuery } from './dashboard.schema';
import type { TriageCategory } from '../triage/triage.schema';
import { syncTiming } from './sync-timing';

@Injectable()
export class DashboardService {
  constructor(
    private readonly repository: DashboardRepository,
    private readonly clock: Clock,
  ) {}

  async metrics() {
    const { messageRows, categoryRows, urgencyRows, syncRows } =
      await this.repository.metrics();

    const toRecord = (rows: Array<{ total: number }>, key: string): Record<string, number> =>
      Object.fromEntries(
        rows.map((row) => [
          String((row as unknown as Record<string, unknown>)[key]),
          Number(row.total),
        ]),
      );

    return {
      messages: toRecord(messageRows, 'status'),
      triage: {
        byCategory: toRecord(categoryRows, 'category'),
        byUrgency: toRecord(urgencyRows, 'urgency'),
      },
      sync: toRecord(syncRows, 'status'),
      generatedAt: this.clock.now().toISOString(),
    };
  }

  async feed(query: IncidentQuery) {
    const { rows, total } = await this.repository.feed(query);
    const syncs = await this.repository.syncsFor(rows.map((row) => row.id));
    const now = this.clock.now();

    return {
      items: rows.map((row) => ({
        id: row.id,
        message_id: row.messageId,
        customer_name: row.customerName,
        message_text: row.messageText,
        received_at: row.receivedAt.toISOString(),
        status: row.status,
        triage: row.category
          ? {
              category: row.category,
              sentiment: row.sentiment,
              urgency: row.urgency,
              summary: row.summary,
              source: row.source,
            }
          : null,
        filter: row.filterDecision
          ? {
              decision: row.filterDecision,
              kind: row.filterKind,
              confidence: row.filterConfidence,
              model: row.filterModel,
              error: row.filterError,
            }
          : null,
        syncs: syncs
          .filter((sync) => sync.messageId === row.id)
          .map((sync) => {
            const timing = syncTiming(sync, now);

            return {
              channel: sync.channel,
              status: sync.status,
              attempts: sync.attempts,
              last_error: sync.lastError,
              external_id: sync.externalId,
              response: sync.response,
              enqueued_at: timing.enqueuedAt,
              sent_at: timing.sentAt,
              elapsed_seconds: timing.elapsedSeconds,
              retry_in_seconds: timing.retryInSeconds,
            };
          }),
      })),
      total,
      limit: query.limit,
      offset: query.offset,
    };
  }

  async overrideCategory(messageRowId: string, category: TriageCategory) {
    const triage = await this.repository.findTriageByMessage(messageRowId);

    if (!triage) {
      throw new NotFoundException('triage result not found for this message');
    }

    const updated = await this.repository.updateCategory(triage.id, category);

    await this.repository.appendAudit({
      actor: 'dashboard',
      action: 'triage.override',
      entityType: 'triage_result',
      entityId: triage.id,
      before: { category: triage.category, source: triage.source },
      after: { category: updated.category, source: updated.source },
    });

    return {
      id: updated.id,
      message_id: updated.messageId,
      category: updated.category,
      sentiment: updated.sentiment,
      urgency: updated.urgency,
      summary: updated.summary,
      source: updated.source,
    };
  }

  async retrySync(messageRowId: string, channel: 'notion' | 'whatsapp') {
    const sync = await this.repository.findSync(messageRowId, channel);

    if (!sync) {
      throw new NotFoundException('sync attempt not found for this message and channel');
    }

    if (sync.status !== 'failed' && sync.status !== 'dead') {
      throw new ConflictException(
        `sync attempt is ${sync.status}; only failed or dead attempts can be retried`,
      );
    }

    const updated = await this.repository.retrySync(sync.id, this.clock.now());

    await this.repository.appendAudit({
      actor: 'dashboard',
      action: 'sync.retry',
      entityType: 'sync_attempt',
      entityId: sync.id,
      before: { status: sync.status, attempts: sync.attempts },
      after: { status: updated.status, attempts: updated.attempts },
    });

    return {
      id: updated.id,
      channel: updated.channel,
      status: updated.status,
      attempts: updated.attempts,
    };
  }

  async requeueTriage(messageRowId: string) {
    const message = await this.repository.findMessage(messageRowId);

    if (!message) {
      throw new NotFoundException('message not found');
    }

    if (message.status !== 'filtered' && message.status !== 'failed') {
      throw new ConflictException(
        `message is ${message.status}; only filtered or failed messages can be requeued`,
      );
    }

    const now = this.clock.now();
    const requeued = await this.repository.requeueForTriage(messageRowId, now);

    if (!requeued) {
      throw new ConflictException('message changed while it was being requeued');
    }

    await this.repository.appendAudit({
      actor: 'dashboard',
      action: 'triage.requeue',
      entityType: 'incoming_message',
      entityId: messageRowId,
      before: { status: message.status },
      after: { status: 'received' },
    });

    return { id: messageRowId, status: 'received' };
  }
}
