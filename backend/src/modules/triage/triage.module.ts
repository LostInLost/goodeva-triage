import { Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Clock } from '../../common/clock';
import { TriageRepository } from '../../database/repositories/triage.repository';
import { TriageService } from './triage.service';
import { TriageWorker } from './triage.worker';
import { LLM_PROVIDER } from './llm/llm-provider';
import { createLlmProvider } from './llm/llm-provider.factory';
import { TRIAGE_FILTER } from './filter/filter-provider';
import { createTriageFilter } from './filter/filter.factory';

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
        const logger = new Logger('TriageModule');

        return createTriageFilter(
          {
            enabled: config.get<boolean>('JEV_ENABLED') ?? false,
            baseUrl:
              config.get<string>('JEV_BASE_URL') ??
              'https://opencode.ai/inference/go/systemone/v1/systemone',
            model: config.get<string>('JEV_MODEL') ?? 'jev-1.14',
            apiKey: config.get<string>('JEV_API_KEY'),
            sessionId: config.get<string>('JEV_SESSION_ID'),
            timeoutMs: config.get<number>('JEV_TIMEOUT_MS') ?? 15_000,
          },
          (message) => logger.warn(message),
        );
      },
    },
  ],
  exports: [TriageService, TriageWorker],
})
export class TriageModule {}
