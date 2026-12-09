export type FilterKind = 'complaint' | 'question' | 'praise' | 'spam' | 'internal' | 'other';

export interface FilterDecision {
  needsTriage: boolean;
  kind: FilterKind;
  /**
   * The filter's probability that the message needs triage. It is persisted in
   * `filter_results.confidence`, but it is not a confidence for `kind`.
   */
  needsTriageProbability: number;
  model: string;
  rawResponse: string;
  latencyMs: number;
}

export interface TriageFilter {
  readonly name: string;
  review(text: string): Promise<FilterDecision>;
}

export const TRIAGE_FILTER = 'TRIAGE_FILTER';
