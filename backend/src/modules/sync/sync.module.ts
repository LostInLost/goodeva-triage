import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Clock } from '../../common/clock';
import { createChannelContentWriter } from '../integrations/channel-content.factory';
import { MockNotionAdapter } from '../integrations/mock-notion.adapter';
import { MockWhatsappAdapter } from '../integrations/mock-whatsapp.adapter';
import { SYNC_ADAPTERS } from '../integrations/sync-adapter';
import { SyncRepository } from '../../database/repositories/sync.repository';
import { SyncService } from './sync.service';
import { SyncWorker } from './sync.worker';
import { SYNC_POLICY, type SyncPolicy } from './sync.policy';

@Module({
  providers: [
    SyncRepository,
    SyncService,
    SyncWorker,
    Clock,
    {
      provide: SYNC_ADAPTERS,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const content = createChannelContentWriter({
          provider: config.get<string>('LLM_PROVIDER') ?? 'mock',
          apiKey: config.get<string>('LLM_API_KEY'),
          model: config.get<string>('LLM_MODEL'),
          baseUrl: config.get<string>('LLM_BASE_URL'),
          // Channel personas return longer text than the triage classifier, so they get
          // their own (larger) deadline instead of the triage timeout.
          timeoutMs: config.get<number>('LLM_CHANNEL_TIMEOUT_MS'),
          sessionId: config.get<string>('LLM_SESSION_ID'),
        });

        return [new MockNotionAdapter(content), new MockWhatsappAdapter(content)];
      },
    },
    {
      provide: SYNC_POLICY,
      inject: [ConfigService],
      useFactory: (config: ConfigService): SyncPolicy => ({
        maxAttempts: config.get<number>('SYNC_MAX_ATTEMPTS') ?? 5,
        leaseMs: config.get<number>('SYNC_LEASE_MS') ?? 60_000,
        baseDelayMs: 1_000,
        maxDelayMs: 60_000,
      }),
    },
  ],
  exports: [SyncService, SyncWorker],
})
export class SyncModule {}
