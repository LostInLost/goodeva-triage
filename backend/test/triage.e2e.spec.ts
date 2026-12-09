import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'bun:test';
import { Test } from '@nestjs/testing';
import type { TestingModule } from '@nestjs/testing';
import {
  LLM_PROVIDER,
  type LlmCompletion,
  type LlmProvider,
} from '../src/modules/triage/llm/llm-provider';
import {
  TRIAGE_FILTER,
  type FilterDecision,
  type TriageFilter,
} from '../src/modules/triage/filter/filter-provider';
import { TriageService } from '../src/modules/triage/triage.service';
import { TriageRepository } from '../src/database/repositories/triage.repository';
import {
  getFilterResult,
  getMessage,
  getTriageResult,
  insertIncomingMessage,
  listSyncAttempts,
  migrateTestDatabase,
  testDatabaseUrl,
  truncateAll,
} from './helpers/test-database';

type ScriptedResponse = { text: string } | { failure: true };
type FilterMode = 'pass' | 'skip' | 'throw';

class ScriptedProvider implements LlmProvider {
  readonly name = 'scripted';
  calls = 0;
  private responses: ScriptedResponse[] = [];

  queue(...responses: ScriptedResponse[]): void {
    this.responses.push(...responses);
  }

  reset(): void {
    this.calls = 0;
    this.responses = [];
  }

  async complete(): Promise<LlmCompletion> {
    const next = this.responses[this.calls];
    this.calls += 1;

    if (!next || 'failure' in next) {
      throw new Error('provider unavailable');
    }

    return { text: next.text, model: 'scripted-model', latencyMs: 5 };
  }
}

class ScriptedFilter implements TriageFilter {
  readonly name = 'scripted-jev';
  calls = 0;
  mode: FilterMode = 'pass';

  reset(): void {
    this.calls = 0;
    this.mode = 'pass';
  }

  async review(): Promise<FilterDecision> {
    this.calls += 1;

    if (this.mode === 'throw') {
      throw new Error('jev timeout');
    }

    const needsTriage = this.mode !== 'skip';

    return {
      needsTriage,
      kind: needsTriage ? 'complaint' : 'spam',
      confidence: 0.92,
      model: 'scripted-jev',
      rawResponse: JSON.stringify({ needs_triage: { noul: needsTriage ? 0.92 : 0.03 } }),
      latencyMs: 4,
    };
  }
}

const validOutput = {
  category: 'bug',
  sentiment: 'negative',
  urgency: 'high',
  summary: 'Customer cannot complete checkout',
};

describe('triage pipeline', () => {
  let moduleRef: TestingModule;
  let triage: TriageService;
  let repository: TriageRepository;
  const provider = new ScriptedProvider();
  const filter = new ScriptedFilter();

  beforeAll(async () => {
    process.env.DATABASE_URL = testDatabaseUrl();
    await migrateTestDatabase();

    const { AppModule } = await import('../src/app.module');
    moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(LLM_PROVIDER)
      .useValue(provider)
      .overrideProvider(TRIAGE_FILTER)
      .useValue(filter)
      .compile();

    triage = moduleRef.get(TriageService);
    repository = moduleRef.get(TriageRepository);
  });

  beforeEach(async () => {
    await truncateAll();
    provider.reset();
    filter.reset();
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  it('persists the parsed LLM output and marks the message triaged', async () => {
    const { id } = await insertIncomingMessage({});
    provider.queue({ text: JSON.stringify(validOutput) });

    const processed = await triage.processNext();

    expect(processed).toBe(true);
    expect(await getTriageResult(id)).toMatchObject({ ...validOutput, source: 'llm' });
    expect((await getMessage(id))?.status).toBe('triaged');
    expect(provider.calls).toBe(1);
  });

  it('parses output wrapped in a markdown code fence', async () => {
    const { id } = await insertIncomingMessage({});
    provider.queue({ text: `\`\`\`json\n${JSON.stringify(validOutput)}\n\`\`\`` });

    await triage.processNext();

    expect(await getTriageResult(id)).toMatchObject({ category: 'bug', source: 'llm' });
  });

  it('falls back after two malformed responses', async () => {
    const { id } = await insertIncomingMessage({
      messageText: 'Aplikasi force close terus',
    });
    provider.queue({ text: 'not json' }, { text: 'still not json' });

    await triage.processNext();

    expect(provider.calls).toBe(2);
    expect(await getTriageResult(id)).toMatchObject({
      category: 'bug',
      source: 'fallback',
    });
    expect((await getMessage(id))?.status).toBe('triaged');
  });

  it('falls back when the provider rejects the request', async () => {
    const { id } = await insertIncomingMessage({ messageText: 'Tagihan saya salah' });
    provider.queue({ failure: true });

    await triage.processNext();

    expect(await getTriageResult(id)).toMatchObject({
      category: 'billing',
      source: 'fallback',
    });
  });

  it('repairs an unknown enum value with one retry', async () => {
    const { id } = await insertIncomingMessage({});
    provider.queue(
      { text: JSON.stringify({ ...validOutput, category: 'other' }) },
      { text: JSON.stringify(validOutput) },
    );

    await triage.processNext();

    expect(provider.calls).toBe(2);
    expect(await getTriageResult(id)).toMatchObject({ category: 'bug', source: 'llm' });
  });

  it('enqueues notion and whatsapp syncs for high urgency', async () => {
    const { id } = await insertIncomingMessage({});
    provider.queue({ text: JSON.stringify(validOutput) });

    await triage.processNext();

    const rows = await listSyncAttempts(id);
    expect(rows.map((row) => row.channel).sort()).toEqual(['notion', 'whatsapp']);
    expect(rows.every((row) => row.status === 'pending')).toBe(true);
  });

  it('does not enqueue syncs for low urgency', async () => {
    const { id } = await insertIncomingMessage({
      messageText: 'Jam operasional layanan pelanggan jam berapa?',
    });
    provider.queue({ text: JSON.stringify({ ...validOutput, urgency: 'low' }) });

    await triage.processNext();

    expect(await listSyncAttempts(id)).toHaveLength(0);
  });

  it('skips the LLM when the filter rejects the message', async () => {
    const { id } = await insertIncomingMessage({
      messageText: 'Promo menarik, klik link ini sekarang',
    });
    filter.mode = 'skip';

    const processed = await triage.processNext();

    expect(processed).toBe(true);
    expect((await getMessage(id))?.status).toBe('filtered');
    expect(await getTriageResult(id)).toBeUndefined();
    expect(provider.calls).toBe(0);
    expect(await getFilterResult(id)).toMatchObject({
      decision: 'skip',
      kind: 'spam',
      model: 'scripted-jev',
    });
  });

  it('continues to the LLM when the filter passes the message', async () => {
    const { id } = await insertIncomingMessage({});
    filter.mode = 'pass';
    provider.queue({ text: JSON.stringify(validOutput) });

    await triage.processNext();

    expect((await getMessage(id))?.status).toBe('triaged');
    expect(provider.calls).toBe(1);
    expect(await getFilterResult(id)).toMatchObject({ decision: 'triage' });
  });

  it('fails open and triages when the filter errors', async () => {
    const { id } = await insertIncomingMessage({});
    filter.mode = 'throw';
    provider.queue({ text: JSON.stringify(validOutput) });

    await triage.processNext();

    expect((await getMessage(id))?.status).toBe('triaged');
    expect(provider.calls).toBe(1);
    expect(await getFilterResult(id)).toMatchObject({ decision: 'triage' });
    expect((await getFilterResult(id))?.error).toContain('jev timeout');
  });

  it('reclaims a message stuck in processing and triages it once', async () => {
    const { id } = await insertIncomingMessage({
      status: 'processing',
      updatedAt: new Date(Date.now() - 5 * 60_000),
    });
    provider.queue({ text: JSON.stringify(validOutput) });

    expect(await triage.reclaimStale(60_000)).toBe(1);
    expect((await getMessage(id))?.status).toBe('received');

    expect(await triage.processNext()).toBe(true);
    expect((await getMessage(id))?.status).toBe('triaged');
    expect(await getTriageResult(id)).toMatchObject({ category: 'bug', source: 'llm' });
    expect(provider.calls).toBe(1);
  });

  it('does not reclaim a claim that is still fresh', async () => {
    const { id } = await insertIncomingMessage({
      status: 'processing',
      updatedAt: new Date(),
    });

    expect(await triage.reclaimStale(60_000)).toBe(0);
    expect((await getMessage(id))?.status).toBe('processing');
    expect(await triage.processNext()).toBe(false);
  });

  it('discards the result of a claim that was reclaimed meanwhile', async () => {
    const { id } = await insertIncomingMessage({
      status: 'processing',
      updatedAt: new Date(Date.now() - 5 * 60_000),
    });

    expect(await triage.reclaimStale(60_000)).toBe(1);

    const saved = await repository.saveResult({
      messageRowId: id,
      output: {
        category: 'bug',
        sentiment: 'negative',
        urgency: 'high',
        summary: 'Customer cannot complete checkout',
      },
      source: 'llm',
      rawResponse: JSON.stringify(validOutput),
      model: 'scripted-model',
      latencyMs: 5,
      channels: [],
    });

    expect(saved).toBe(false);
    expect(await getTriageResult(id)).toBeUndefined();
    expect((await getMessage(id))?.status).toBe('received');
  });

  it('keeps the first filter decision when a reclaimed message is filtered again', async () => {
    const { id } = await insertIncomingMessage({
      status: 'processing',
      updatedAt: new Date(Date.now() - 5 * 60_000),
    });

    const first = await repository.saveFilterResult({
      messageRowId: id,
      decision: 'triage',
      kind: 'complaint',
      confidence: 0.92,
      model: 'scripted-jev',
      rawResponse: null,
      latencyMs: 4,
      error: null,
    });
    expect(first).toBe('triage');

    const second = await repository.saveFilterResult({
      messageRowId: id,
      decision: 'skip',
      kind: 'spam',
      confidence: 0.95,
      model: 'scripted-jev',
      rawResponse: null,
      latencyMs: 4,
      error: null,
    });

    expect(second).toBe('triage');
    expect(await getFilterResult(id)).toMatchObject({ decision: 'triage', kind: 'complaint' });
    expect((await getMessage(id))?.status).toBe('processing');
  });
});
