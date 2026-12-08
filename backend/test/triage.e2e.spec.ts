import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'bun:test';
import { Test } from '@nestjs/testing';
import type { TestingModule } from '@nestjs/testing';
import {
  LLM_PROVIDER,
  type LlmCompletion,
  type LlmProvider,
} from '../src/modules/triage/llm/llm-provider';
import { TriageService } from '../src/modules/triage/triage.service';
import {
  getMessage,
  getTriageResult,
  insertIncomingMessage,
  listSyncAttempts,
  migrateTestDatabase,
  testDatabaseUrl,
  truncateAll,
} from './helpers/test-database';

type ScriptedResponse = { text: string } | { failure: true };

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

const validOutput = {
  category: 'bug',
  sentiment: 'negative',
  urgency: 'high',
  summary: 'Customer cannot complete checkout',
};

describe('triage pipeline', () => {
  let moduleRef: TestingModule;
  let triage: TriageService;
  const provider = new ScriptedProvider();

  beforeAll(async () => {
    process.env.DATABASE_URL = testDatabaseUrl();
    await migrateTestDatabase();

    const { AppModule } = await import('../src/app.module');
    moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(LLM_PROVIDER)
      .useValue(provider)
      .compile();

    triage = moduleRef.get(TriageService);
  });

  beforeEach(async () => {
    await truncateAll();
    provider.reset();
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
});
