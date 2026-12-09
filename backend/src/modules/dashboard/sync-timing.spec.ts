import { describe, expect, it } from 'bun:test';
import type { SyncRow } from '../../database/repositories/dashboard.repository';
import { syncTiming } from './sync-timing';

const NOW = new Date('2026-12-09T10:00:10Z');

function sync(overrides: Partial<SyncRow> = {}): SyncRow {
  return {
    messageId: 'row-1',
    channel: 'notion',
    status: 'pending',
    attempts: 0,
    lastError: null,
    externalId: null,
    response: null,
    createdAt: new Date('2026-12-09T10:00:00Z'),
    updatedAt: new Date('2026-12-09T10:00:00Z'),
    nextRetryAt: new Date('2026-12-09T10:00:00Z'),
    ...overrides,
  };
}

describe('syncTiming', () => {
  it('reports how long a delivered sync took', () => {
    const timing = syncTiming(
      sync({
        status: 'sent',
        updatedAt: new Date('2026-12-09T10:00:04Z'),
        externalId: 'notion-page-1',
      }),
      NOW,
    );

    expect(timing).toEqual({
      enqueuedAt: '2026-12-09T10:00:00.000Z',
      sentAt: '2026-12-09T10:00:04.000Z',
      elapsedSeconds: 4,
      retryInSeconds: null,
    });
  });

  it('measures a pending sync against now and leaves sent_at empty', () => {
    const timing = syncTiming(sync(), NOW);

    expect(timing).toMatchObject({ sentAt: null, elapsedSeconds: 10, retryInSeconds: null });
  });

  it('reports the next retry for a failed sync', () => {
    const timing = syncTiming(
      sync({
        status: 'failed',
        updatedAt: new Date('2026-12-09T10:00:06Z'),
        nextRetryAt: new Date('2026-12-09T10:00:13Z'),
      }),
      NOW,
    );

    expect(timing).toMatchObject({ sentAt: null, elapsedSeconds: 10, retryInSeconds: 3 });
  });

  it('never reports negative time when the schedule already passed', () => {
    const timing = syncTiming(
      sync({ status: 'failed', nextRetryAt: new Date('2026-12-09T09:59:00Z') }),
      NOW,
    );

    expect(timing.retryInSeconds).toBe(0);
  });
});
