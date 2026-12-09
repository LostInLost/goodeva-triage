import { describe, expect, it } from 'bun:test';
import type { FilterKind } from './filter-provider';
import { gateDecision } from './gate-policy';
import { FILTER_CORPUS } from '../../../../test/fixtures/filter-corpus';

const ALL_KINDS: FilterKind[] = [
  'complaint',
  'question',
  'praise',
  'spam',
  'internal',
  'other',
];

describe('gateDecision', () => {
  it('skips only when the kind needs no action and the filter agrees', () => {
    const expected: Array<[FilterKind, boolean, 'triage' | 'skip']> = [
      ['complaint', true, 'triage'],
      ['complaint', false, 'triage'],
      ['question', true, 'triage'],
      ['question', false, 'triage'],
      ['spam', true, 'triage'],
      ['spam', false, 'skip'],
      ['praise', true, 'triage'],
      ['praise', false, 'skip'],
      ['internal', true, 'triage'],
      ['internal', false, 'skip'],
      ['other', true, 'triage'],
      ['other', false, 'skip'],
    ];

    for (const [kind, needsTriage, gate] of expected) {
      expect({ kind, needsTriage, gate: gateDecision({ kind, needsTriage }) }).toEqual({
        kind,
        needsTriage,
        gate,
      });
    }
  });

  it('never skips a message an operator must handle', () => {
    for (const kind of ['complaint', 'question'] as FilterKind[]) {
      expect(gateDecision({ kind, needsTriage: false })).toBe('triage');
      expect(gateDecision({ kind, needsTriage: true })).toBe('triage');
    }
  });

  it('only skips when the filter sees no need for triage', () => {
    for (const kind of ALL_KINDS) {
      if (gateDecision({ kind, needsTriage: false }) === 'skip') {
        expect(kind).not.toBe('complaint');
        expect(kind).not.toBe('question');
      }

      expect(gateDecision({ kind, needsTriage: true })).toBe('triage');
    }
  });

  it('matches the regression corpus', () => {
    for (const item of FILTER_CORPUS) {
      expect({
        id: item.id,
        gate: gateDecision({ kind: item.answer.kind, needsTriage: item.answer.needsTriage }),
      }).toEqual({ id: item.id, gate: item.expectGate });
    }
  });
});
