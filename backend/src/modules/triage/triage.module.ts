import { Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Clock } from '../../common/clock';
import { TriageRepository } from '../../database/repositories/triage.repository';
import { TriageService } from './triage.service';
import { TriageWorker } from './triage.worker';
import { LLM_PROVIDER } from './llm/llm-provider';
import { createLlmProvider } from './llm/llm-provider.factory';
import { TRIAGE_FILTER } from './filter/filter-provider';
import { JevFilter } from './filter/jev.filter';

@Module({
  providers: [
    TriageRepository,
    TriageService,
    TriageWorker,
    Clock,
    {
      provide: LLM_PROVIDER,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        createLlmProvider({
          provider: config.get<string>('LLM_PROVIDER') ?? 'mock',
          apiKey: config.get<string>('LLM_API_KEY'),
          model: config.get<string>('LLM_MODEL'),
          baseUrl: config.get<string>('LLM_BASE_URL'),
          timeoutMs: config.get<number>('LLM_TIMEOUT_MS'),
          sessionId: config.get<string>('LLM_SESSION_ID'),
        }),
    },
    {
      provide: TRIAGE_FILTER,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        if (!config.get<boolean>('JEV_ENABLED')) {
          return null;
        }

        const apiKey = config.get<string>('JEV_API_KEY');

        if (!apiKey) {
          new Logger('TriageModule').warn(
            'JEV_ENABLED=true but JEV_API_KEY is empty; using the LLM without a filter',
          );
          return null;
        }

        return new JevFilter({
          baseUrl: config.get<string>('JEV_BASE_URL')!,
          model: config.get<string>('JEV_MODEL')!,
          apiKey,
          sessionId: config.get<string>('JEV_SESSION_ID'),
          timeoutMs: config.get<number>('JEV_TIMEOUT_MS')!,
        });
      },
    },
  ],
  exports: [TriageService, TriageWorker],
})
export class TriageModule {}
