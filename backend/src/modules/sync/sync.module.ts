import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Clock } from '../../common/clock';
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
      useFactory: () => [new MockNotionAdapter(), new MockWhatsappAdapter()],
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
