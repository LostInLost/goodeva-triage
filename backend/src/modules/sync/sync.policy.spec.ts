import { describe, expect, it } from 'bun:test';
import { backoffDelay, isDeadLetter } from './sync.policy';

const policy = { baseDelayMs: 1000, maxDelayMs: 10_000 };

describe('backoffDelay', () => {
  it('grows exponentially with the attempt number', () => {
    expect(backoffDelay(1, 0, policy)).toBe(1000);
    expect(backoffDelay(2, 0, policy)).toBe(2000);
    expect(backoffDelay(3, 0, policy)).toBe(4000);
  });

  it('adds jitter but never exceeds the cap', () => {
    expect(backoffDelay(3, 0.5, policy)).toBe(4500);
    expect(backoffDelay(10, 0.9, policy)).toBe(10_000);
  });
});

describe('isDeadLetter', () => {
  it('marks the attempt as dead once the maximum is reached', () => {
    expect(isDeadLetter(2, 3)).toBe(false);
    expect(isDeadLetter(3, 3)).toBe(true);
  });
});

