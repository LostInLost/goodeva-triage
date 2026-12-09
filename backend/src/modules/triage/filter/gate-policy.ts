import type { FilterKind } from './filter-provider';

export type GateDecision = 'triage' | 'skip';

/**
 * Kinds an operator must handle. They always reach the LLM, even when the filter
 * reports a low triage probability: dropping a complaint is the expensive mistake.
 */
const ACTIONABLE_KINDS: ReadonlySet<FilterKind> = new Set(['complaint', 'question']);

/**
 * Decides whether a reviewed message reaches the LLM.
 *
 * A message is skipped only when the filter both reports that it needs no triage and
 * does not classify it as a complaint or question. Any disagreement escalates to
 * triage. The skip set is a strict subset of the previous `needsTriage`-only gate, so
 * this change cannot add a false negative.
 */
export function gateDecision(input: { kind: FilterKind; needsTriage: boolean }): GateDecision {
  return ACTIONABLE_KINDS.has(input.kind) || input.needsTriage ? 'triage' : 'skip';
}
