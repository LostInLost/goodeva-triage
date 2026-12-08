export const SYNC_POLICY = 'SYNC_POLICY';

export interface SyncPolicy {
  maxAttempts: number;
  leaseMs: number;
  baseDelayMs: number;
  maxDelayMs: number;
}

export const DEFAULT_SYNC_POLICY: SyncPolicy = {
  maxAttempts: 5,
  leaseMs: 60_000,
  baseDelayMs: 1_000,
  maxDelayMs: 60_000,
};

/** Exponential backoff with jitter, capped at `maxDelayMs`. */
export function backoffDelay(
  attempt: number,
  random: number,
  policy: Pick<SyncPolicy, 'baseDelayMs' | 'maxDelayMs'> = DEFAULT_SYNC_POLICY,
): number {
  const exponential = policy.baseDelayMs * 2 ** Math.max(attempt - 1, 0);
  const jitter = Math.floor(random * policy.baseDelayMs);
  return Math.min(exponential + jitter, policy.maxDelayMs);
}

export function isDeadLetter(attempt: number, maxAttempts: number): boolean {
  return attempt >= maxAttempts;
}

