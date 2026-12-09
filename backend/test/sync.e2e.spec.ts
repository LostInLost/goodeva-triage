import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'bun:test';
import { Test } from '@nestjs/testing';
import type { TestingModule } from '@nestjs/testing';
import { Clock } from '../src/common/clock';
import {
  SYNC_ADAPTERS,
  type SyncAdapter,
  type SyncChannel,
  type SyncPayload,
  type SyncResult,
} from '../src/modules/integrations/sync-adapter';
import { SYNC_POLICY } from '../src/modules/sync/sync.policy';
import { SyncRepository } from '../src/database/repositories/sync.repository';
import { SyncService } from '../src/modules/sync/sync.service';
import {
  insertSyncAttempt,
  insertTriagedMessage,
  listSyncAttempts,
  migrateTestDatabase,
  testDatabaseUrl,
  truncateAll,
} from './helpers/test-database';

class FakeClock extends Clock {
  private current = new Date('2026-12-01T00:00:00Z');

  now(): Date {
    return this.current;
  }

  advance(ms: number): void {
    this.current = new Date(this.current.getTime() + ms);
  }
}

class ScriptedAdapter implements SyncAdapter {
  calls = 0;
  lastPayload: SyncPayload | null = null;
  private steps: Array<'ok' | '429' | '500'> = [];

  constructor(readonly channel: SyncChannel) {}

  queue(...steps: Array<'ok' | '429' | '500'>): void {
    this.steps.push(...steps);
  }

  reset(): void {
    this.calls = 0;
    this.lastPayload = null;
    this.steps = [];
  }

  async send(payload: SyncPayload): Promise<SyncResult> {
    this.lastPayload = payload;
    const step = this.steps[this.calls] ?? 'ok';
    this.calls += 1;

    if (step !== 'ok') {
      throw new Error(`external API responded with ${step}`);
    }

    return {
      externalId: `${this.channel}-${payload.messageId}`,
      response: {
        title: `${this.channel} artifact for ${payload.messageId}`,
        body: payload.messageText,
        url: `https://mock.invalid/${payload.messageId}`,
      },
    };
  }
}

describe('sync delivery', () => {
  let moduleRef: TestingModule;
  let sync: SyncService;
  let repository: SyncRepository;
  const clock = new FakeClock();
  const notion = new ScriptedAdapter('notion');
  const whatsapp = new ScriptedAdapter('whatsapp');

  beforeAll(async () => {
    process.env.DATABASE_URL = testDatabaseUrl();
    await migrateTestDatabase();

    const { AppModule } = await import('../src/app.module');
    moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(Clock)
      .useValue(clock)
      .overrideProvider(SYNC_ADAPTERS)
      .useValue([notion, whatsapp])
      .overrideProvider(SYNC_POLICY)
      .useValue({ maxAttempts: 3, leaseMs: 1000, baseDelayMs: 100, maxDelayMs: 1000 })
      .compile();

    sync = moduleRef.get(SyncService);
    repository = moduleRef.get(SyncRepository);
  });

  beforeEach(async () => {
    await truncateAll();
    notion.reset();
    whatsapp.reset();
    clock.advance(0);
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  it('delivers a pending sync and stores the external id', async () => {
    const { id } = await insertTriagedMessage({});
    await insertSyncAttempt(id, 'notion');

    expect(await sync.processNext()).toBe(true);

    const [row] = await listSyncAttempts(id);
    expect(row).toMatchObject({ status: 'sent', attempts: 1, channel: 'notion' });
    expect(row.externalId?.startsWith('notion-')).toBe(true);
    expect(row.response).toMatchObject({ body: 'Aplikasi force close saat klik bayar' });
    expect(notion.lastPayload).toMatchObject({
      senderPhone: '+6281234567890',
      messageText: 'Aplikasi force close saat klik bayar',
      urgency: 'high',
    });
  });

  it('retries a 429 and eventually succeeds', async () => {
    const { id } = await insertTriagedMessage({});
    await insertSyncAttempt(id, 'notion');
    notion.queue('429', '429', 'ok');

    await sync.processNext();
    clock.advance(500);
    await sync.processNext();
    clock.advance(1000);
    await sync.processNext();

    const [row] = await listSyncAttempts(id);
    expect(row).toMatchObject({ status: 'sent', attempts: 3 });
  });

  it('dead-letters a sync after exhausting retries', async () => {
    const { id } = await insertTriagedMessage({});
    await insertSyncAttempt(id, 'whatsapp');
    whatsapp.queue('500', '500', '500');

    await sync.processNext();
    clock.advance(500);
    await sync.processNext();
    clock.advance(1000);
    await sync.processNext();

    const [row] = await listSyncAttempts(id);
    expect(row).toMatchObject({ status: 'dead', attempts: 3 });
    expect(row.lastError).toContain('500');
  });

  it('reclaims a sending row whose lease expired', async () => {
    const { id } = await insertTriagedMessage({});
    await insertSyncAttempt(id, 'notion');

    const claimed = await repository.claimDue(clock.now());
    expect(claimed).not.toBeNull();

    clock.advance(2500);
    expect(await sync.reclaimStale()).toBe(1);

    const [row] = await listSyncAttempts(id);
    expect(row).toMatchObject({ status: 'pending', leasedAt: null });
    expect(row.lastError).toContain('lease expired');
  });
});
