import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'bun:test';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ZodValidationPipe } from 'nestjs-zod';
import request from 'supertest';
import {
  getMessage,
  getTriageResult,
  insertFilteredMessage,
  insertIncomingMessage,
  insertSyncAttempt,
  insertTriagedMessage,
  listAuditEntries,
  listSyncAttempts,
  migrateTestDatabase,
  testDatabaseUrl,
  truncateAll,
} from './helpers/test-database';

describe('dashboard API', () => {
  let app: INestApplication;

  beforeAll(async () => {
    process.env.DATABASE_URL = testDatabaseUrl();
    await migrateTestDatabase();

    const { AppModule } = await import('../src/app.module');
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ZodValidationPipe());
    await app.init();
  });

  beforeEach(async () => {
    await truncateAll();
  });

  afterAll(async () => {
    await app.close();
  });

  it('reports message, triage, and sync metrics', async () => {
    await insertTriagedMessage({ urgency: 'high' });
    await insertIncomingMessage({});

    const response = await request(app.getHttpServer())
      .get('/api/dashboard/metrics')
      .expect(200);

    expect(response.body.messages.triaged).toBe(1);
    expect(response.body.messages.received).toBe(1);
    expect(response.body.triage.byCategory.bug).toBe(1);
    expect(response.body.triage.byUrgency.high).toBe(1);
  });

  it('lists the incident feed with filters and sync state', async () => {
    const { id } = await insertTriagedMessage({ urgency: 'high' });
    await insertSyncAttempt(id, 'notion', 'failed');
    await insertTriagedMessage({ urgency: 'low' });

    const high = await request(app.getHttpServer())
      .get('/api/dashboard/incidents?urgency=high')
      .expect(200);

    expect(high.body.total).toBe(1);
    expect(high.body.items[0].syncs[0]).toMatchObject({
      channel: 'notion',
      status: 'failed',
    });

    const billing = await request(app.getHttpServer())
      .get('/api/dashboard/incidents?category=billing')
      .expect(200);

    expect(billing.body.items).toHaveLength(0);
  });

  it('exposes the mock delivery artifact for each delivered sync', async () => {
    const { id } = await insertTriagedMessage({ urgency: 'high' });
    await insertSyncAttempt(id, 'notion', 'sent', {
      title: '[HIGH] bug — Test Customer',
      url: 'https://notion.invalid/pages/notion-page-1',
    });
    await insertSyncAttempt(id, 'whatsapp', 'sent', {
      to: '+6281******890',
      text: 'Halo Test Customer, laporan Anda diterima.',
    });

    const response = await request(app.getHttpServer())
      .get('/api/dashboard/incidents?urgency=high')
      .expect(200);

    const syncs = response.body.items[0].syncs as Array<Record<string, unknown>>;
    const notion = syncs.find((sync) => sync.channel === 'notion');
    const whatsapp = syncs.find((sync) => sync.channel === 'whatsapp');

    expect(notion?.response).toMatchObject({ title: '[HIGH] bug — Test Customer' });
    expect(whatsapp?.response).toMatchObject({ to: '+6281******890' });
    expect(typeof notion?.enqueued_at).toBe('string');
    expect(typeof notion?.sent_at).toBe('string');
    expect(typeof notion?.elapsed_seconds).toBe('number');
    expect(notion?.elapsed_seconds as number).toBeGreaterThanOrEqual(0);
    expect(notion?.retry_in_seconds).toBeNull();
  });

  it('reports a null artifact for a sync that was not delivered yet', async () => {
    const { id } = await insertTriagedMessage({});
    await insertSyncAttempt(id, 'notion', 'pending');

    const response = await request(app.getHttpServer())
      .get('/api/dashboard/incidents')
      .expect(200);

    const sync = response.body.items[0].syncs[0] as Record<string, unknown>;
    expect(sync.response).toBeNull();
    expect(sync.sent_at).toBeNull();
    expect(typeof sync.elapsed_seconds).toBe('number');
  });

  it('reports the retry countdown for a failed sync', async () => {
    const { id } = await insertTriagedMessage({});
    await insertSyncAttempt(id, 'whatsapp', 'failed');

    const response = await request(app.getHttpServer())
      .get('/api/dashboard/incidents')
      .expect(200);

    const sync = response.body.items[0].syncs[0] as Record<string, unknown>;
    expect(sync.sent_at).toBeNull();
    expect(typeof sync.retry_in_seconds).toBe('number');
    expect(sync.retry_in_seconds as number).toBeGreaterThanOrEqual(0);
  });

  it('rejects an invalid feed filter with 422', async () => {
    await request(app.getHttpServer())
      .get('/api/dashboard/incidents?urgency=urgent')
      .expect(422);
  });

  it('overrides the category and records an audit entry', async () => {
    const { id } = await insertTriagedMessage({});

    const response = await request(app.getHttpServer())
      .patch(`/api/dashboard/incidents/${id}/triage`)
      .send({ category: 'billing' })
      .expect(200);

    expect(response.body).toMatchObject({ category: 'billing', source: 'manual' });

    const triage = await getTriageResult(id);
    expect(triage).toMatchObject({ category: 'billing', source: 'manual' });

    const audit = await listAuditEntries(triage!.id);
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({
      action: 'triage.override',
      before: { category: 'bug' },
      after: { category: 'billing' },
    });
  });

  it('returns 404 when overriding a message without triage', async () => {
    const { id } = await insertIncomingMessage({});

    await request(app.getHttpServer())
      .patch(`/api/dashboard/incidents/${id}/triage`)
      .send({ category: 'billing' })
      .expect(404);
  });

  it('retries a failed sync exactly once', async () => {
    const { id } = await insertTriagedMessage({});
    await insertSyncAttempt(id, 'notion', 'failed');

    await request(app.getHttpServer())
      .post(`/api/dashboard/incidents/${id}/syncs/notion/retry`)
      .expect(200);

    const [sync] = await listSyncAttempts(id);
    expect(sync).toMatchObject({ status: 'pending', attempts: 0, lastError: null });

    await request(app.getHttpServer())
      .post(`/api/dashboard/incidents/${id}/syncs/notion/retry`)
      .expect(409);
  });

  it('refuses to retry a sync that already succeeded', async () => {
    const { id } = await insertTriagedMessage({});
    await insertSyncAttempt(id, 'whatsapp', 'sent');

    await request(app.getHttpServer())
      .post(`/api/dashboard/incidents/${id}/syncs/whatsapp/retry`)
      .expect(409);
  });

  it('shows filtered messages and requeues them for triage', async () => {
    const { id } = await insertFilteredMessage({ kind: 'spam', confidence: 0.97 });

    const filtered = await request(app.getHttpServer())
      .get('/api/dashboard/incidents?status=filtered')
      .expect(200);

    expect(filtered.body.items).toHaveLength(1);
    expect(filtered.body.items[0].filter).toMatchObject({
      decision: 'skip',
      kind: 'spam',
    });

    await request(app.getHttpServer())
      .post(`/api/dashboard/incidents/${id}/triage`)
      .expect(200);

    const requeued = await getMessage(id);
    expect(requeued?.status).toBe('received');
    expect(requeued?.filterBypass).toBe(true);

    await request(app.getHttpServer())
      .post(`/api/dashboard/incidents/${id}/triage`)
      .expect(409);
  });

  it('rejects requeueing a message that was already triaged', async () => {
    const { id } = await insertTriagedMessage({});

    await request(app.getHttpServer())
      .post(`/api/dashboard/incidents/${id}/triage`)
      .expect(409);
  });
});
