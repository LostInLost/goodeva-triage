export interface TriageRequest {
  text: string;
  previousInvalidOutput?: string;
}

export interface LlmCompletion {
  text: string;
  model: string;
  latencyMs: number;
}

export interface LlmProvider {
  readonly name: string;
  complete(request: TriageRequest): Promise<LlmCompletion>;
}

export const LLM_PROVIDER = 'LLM_PROVIDER';

