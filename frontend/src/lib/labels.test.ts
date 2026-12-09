import { describe, expect, it } from 'vitest';
import {
  CATEGORY_LABEL,
  FILTER_KIND_LABEL,
  labelForFilterKind,
  SENTIMENT_LABEL,
  STATUS_LABEL,
  SYNC_CHANNEL_LABEL,
  SYNC_STATUS_LABEL,
  URGENCY_LABEL,
} from './labels';

const maps = [
  ['category', CATEGORY_LABEL],
  ['urgency', URGENCY_LABEL],
  ['sentiment', SENTIMENT_LABEL],
  ['status', STATUS_LABEL],
  ['sync status', SYNC_STATUS_LABEL],
  ['sync channel', SYNC_CHANNEL_LABEL],
  ['filter kind', FILTER_KIND_LABEL],
] as const;

describe('UI labels', () => {
  it('maps every enum value to a non-empty human label', () => {
    for (const [name, map] of maps) {
      for (const [key, label] of Object.entries(map)) {
        expect(label.trim().length, `${name}.${key}`).toBeGreaterThan(0);
      }
    }
  });

  it('does not show the raw category identifier as the label', () => {
    expect(CATEGORY_LABEL).toEqual({
      bug: 'Bug',
      billing: 'Tagihan',
      feature_request: 'Fitur',
      general_inquiry: 'Umum',
    });
  });

  it('falls back to a readable label for unknown filter kinds', () => {
    expect(labelForFilterKind('complaint')).toBe('Keluhan');
    expect(labelForFilterKind('spam')).toBe('Spam');
    expect(labelForFilterKind('unknown')).toBe('Lainnya');
    expect(labelForFilterKind(null)).toBe('Lainnya');
  });
});
