import { describe, expect, it } from 'bun:test';
import type { SyncPayload, WhatsappReply } from './sync-adapter';
import { MockWhatsappAdapter } from './mock-whatsapp.adapter';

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

describe('MockWhatsappAdapter', () => {
  const adapter = new MockWhatsappAdapter();

  it('replies to the masked sender number', async () => {
    const result = await adapter.send(payload);
    const reply = result.response as WhatsappReply;

    expect(result.externalId).toBe('wa-message-MSG-1');
    expect(reply.to).toBe('+6281******890');
  });

  it('writes a reply that names the customer and the priority', async () => {
    const result = await adapter.send(payload);
    const reply = result.response as WhatsappReply;

    expect(reply.text).toContain('Budi Santoso');
    expect(reply.text).toContain('prioritas kritis');
  });

  it('never serialises the full phone number', async () => {
    const result = await adapter.send(payload);

    expect(JSON.stringify(result)).not.toContain('+6281234567890');
  });
});
