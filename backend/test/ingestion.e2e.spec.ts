import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'bun:test';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import {
  countIncomingMessages,
  migrateTestDatabase,
  testDatabaseUrl,
  truncateAll,
} from './helpers/test-database';

const validPayload = {
  message_id: 'MSG-2026-001',
  sender_phone: '+6281234567890',
  customer_name: 'Budi Santoso',
  message_text: 'Aplikasi selalu force close saat saya klik tombol bayar!',
  timestamp: '2026-11-30T10:00:00Z',
};

describe('POST /api/webhooks/incoming-message', () => {
  let app: INestApplication;

  beforeAll(async () => {
    process.env.DATABASE_URL = testDatabaseUrl();
    await migrateTestDatabase();

    const { AppModule } = await import('../src/app.module');
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });

  beforeEach(async () => {
    await truncateAll();
  });

  afterAll(async () => {
    await app.close();
  });

  it('accepts a valid payload with 202 and stores the message once', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/webhooks/incoming-message')
      .send(validPayload);

    expect(response.status).toBe(202);
    expect(response.body).toMatchObject({
      duplicate: false,
      data: { message_id: validPayload.message_id, status: 'received' },
    });
    expect(await countIncomingMessages()).toBe(1);
  });

  it('rejects an invalid phone with 422 and stores nothing', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/webhooks/incoming-message')
      .send({ ...validPayload, sender_phone: '081234567890' });

    expect(response.status).toBe(422);
    expect(await countIncomingMessages()).toBe(0);
  });

  it('returns 200 for a duplicate message_id and keeps a single row', async () => {
    await request(app.getHttpServer())
      .post('/api/webhooks/incoming-message')
      .send(validPayload)
      .expect(202);

    const duplicate = await request(app.getHttpServer())
      .post('/api/webhooks/incoming-message')
      .send(validPayload);

    expect(duplicate.status).toBe(200);
    expect(duplicate.body).toMatchObject({ duplicate: true });
    expect(await countIncomingMessages()).toBe(1);
  });
});

