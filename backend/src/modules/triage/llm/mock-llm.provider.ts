import { Injectable } from '@nestjs/common';
import { classifyMessage } from '../triage.fallback';
import type { LlmCompletion, LlmProvider, TriageRequest } from './llm-provider';

@Injectable()
export class MockLlmProvider implements LlmProvider {
  readonly name = 'mock';

  async complete(request: TriageRequest): Promise<LlmCompletion> {
    const startedAt = Date.now();
    const output = classifyMessage(request.text);

    return {
      text: JSON.stringify(output),
      model: 'mock-triage-v1',
      latencyMs: Date.now() - startedAt,
    };
  }
}

