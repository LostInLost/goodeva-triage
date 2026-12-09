import type { SyncRow } from '../../database/repositories/dashboard.repository';

export interface SyncTiming {
  enqueuedAt: string;
  sentAt: string | null;
  elapsedSeconds: number;
  retryInSeconds: number | null;
}

function secondsBetween(from: Date, to: Date): number {
  return Math.max(0, Math.round((to.getTime() - from.getTime()) / 1000));
}

/**
 * Turns raw sync timestamps into the numbers the dashboard shows: how long a delivery
 * took (or has been waiting) and how long until the next retry.
 */
export function syncTiming(sync: SyncRow, now: Date): SyncTiming {
  const delivered = sync.status === 'sent';

  return {
    enqueuedAt: sync.createdAt.toISOString(),
    sentAt: delivered ? sync.updatedAt.toISOString() : null,
    // For a delivered row `updated_at` is the send time; otherwise measure up to now.
    elapsedSeconds: secondsBetween(sync.createdAt, delivered ? sync.updatedAt : now),
    retryInSeconds:
      sync.status === 'failed'
        ? Math.max(0, Math.ceil((sync.nextRetryAt.getTime() - now.getTime()) / 1000))
        : null,
  };
}
