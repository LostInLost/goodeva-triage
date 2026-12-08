import { randomUUID } from 'node:crypto';
import type { FilterDecision, FilterKind, TriageFilter } from './filter-provider';

const FILTER_KINDS: FilterKind[] = [
  'complaint',
  'question',
  'praise',
  'spam',
  'internal',
  'other',
];

const QUESTIONS = {
  needs_triage: {
    type: 'noul',
    instructions:
      'Does this customer message need to be handled by the support team? Spam, greetings, internal chatter, and pure praise can be skipped.',
    criteria: {
      true: 'A complaint, request, or question that an operator must handle',
      false: 'Spam, greeting, internal message, or praise that needs no action',
    },
  },
  message_kind: {
    type: 'choice',
    instructions: 'What kind of message is this?',
    criteria: {
      complaint: 'Reports a problem, defect, or bad experience',
      question: 'Asks for information or help',
      praise: 'Positive feedback with no action needed',
      spam: 'Promotional or irrelevant junk',
      internal: 'From an internal team member, not a customer',
      other: 'Anything else',
    },
  },
};

interface JevAnswers {
  needs_triage?: { noul?: number };
  message_kind?: { choice?: string };
}

interface JevResponse {
  answers?: JevAnswers;
}

export interface JevOptions {
  baseUrl: string;
  model: string;
  apiKey: string;
  sessionId?: string;
  timeoutMs: number;
  fetchImpl?: typeof fetch;
}

export class JevFilter implements TriageFilter {
  readonly name = 'jev';
  private readonly sessionId: string;
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly options: JevOptions) {
    this.sessionId = options.sessionId ?? randomUUID();
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async review(text: string): Promise<FilterDecision> {
    const startedAt = Date.now();
    const response = await this.fetchImpl(this.options.baseUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.options.apiKey}`,
        'Content-Type': 'application/json',
        'x-opencode-session': this.sessionId,
      },
      body: JSON.stringify({
        model: this.options.model,
        state: text,
        questions: QUESTIONS,
      }),
      signal: AbortSignal.timeout(this.options.timeoutMs),
    });

    if (!response.ok) {
      throw new Error(`jev responded with ${response.status}`);
    }

    const body = (await response.json()) as JevResponse;
    const probability = body.answers?.needs_triage?.noul ?? 0;
    const rawKind = body.answers?.message_kind?.choice;
    const kind: FilterKind =
      rawKind && FILTER_KINDS.includes(rawKind as FilterKind)
        ? (rawKind as FilterKind)
        : 'other';

    return {
      needsTriage: probability >= 0.5,
      kind,
      confidence: probability,
      model: this.options.model,
      rawResponse: JSON.stringify(body.answers ?? {}),
      latencyMs: Date.now() - startedAt,
    };
  }
}

