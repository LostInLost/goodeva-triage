import { describe, expect, it } from 'bun:test';
import type { NotionTicket, SyncPayload } from './sync-adapter';
import { MockNotionAdapter } from './mock-notion.adapter';

const payload: SyncPayload = {
  messageRowId: 'row-1',
  messageId: 'MSG-1',
  senderPhone: '+6281234567890',
  customerName: 'Budi Santoso',
  messageText: 'Aplikasi force close saat klik bayar',
  category: 'bug',
  urgency: 'critical',
  summary: 'Pembayaran gagal total',
};

describe('MockNotionAdapter', () => {
  const adapter = new MockNotionAdapter();

  it('creates a ticket that carries urgency, category, and customer', async () => {
    const result = await adapter.send(payload);
    const ticket = result.response as NotionTicket;

    expect(result.externalId).toBe('notion-page-MSG-1');
    expect(ticket.title).toBe('[CRITICAL] bug — Budi Santoso');
  });

  it('puts the customer message and triage summary in the ticket body', async () => {
    const result = await adapter.send(payload);
    const ticket = result.response as NotionTicket;

    expect(ticket.body).toBe(
      'Aplikasi force close saat klik bayar\n\nRingkasan triase: Pembayaran gagal total',
    );
  });

  it('links the ticket through a reserved mock domain', async () => {
    const result = await adapter.send(payload);
    const ticket = result.response as NotionTicket;

    expect(ticket.url).toBe('https://notion.invalid/pages/notion-page-MSG-1');
  });
});
