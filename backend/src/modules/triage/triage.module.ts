import { Module } from '@nestjs/common';
import { TriageRepository } from './triage.repository';
import { TriageService } from './triage.service';
import { TriageWorker } from './triage.worker';
import { LLM_PROVIDER } from './llm/llm-provider';
import { MockLlmProvider } from './llm/mock-llm.provider';

@Module({
  providers: [
    TriageRepository,
    TriageService,
    TriageWorker,
    { provide: LLM_PROVIDER, useClass: MockLlmProvider },
  ],
  exports: [TriageService, TriageWorker],
})
export class TriageModule {}

