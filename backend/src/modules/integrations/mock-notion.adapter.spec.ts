import { describe, expect, it } from 'bun:test';
import type { ChannelContentWriter, ChannelWriteInput } from './channel-content.writer';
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

class FakeContentWriter implements ChannelContentWriter {
  readonly name = 'fake';
  lastInput: ChannelWriteInput | null = null;

  constructor(private readonly text: string) {}

  async write(input: ChannelWriteInput): Promise<string> {
    this.lastInput = input;
    return this.text;
  }
}

describe('MockNotionAdapter', () => {
  const writer = new FakeContentWriter('[HIGH] tiket detail dari writer');
  const adapter = new MockNotionAdapter(writer);

  it('creates a ticket that carries urgency, category, and customer', async () => {
    const result = await adapter.send(payload);
    const ticket = result.response as NotionTicket;

    expect(result.externalId).toBe('notion-page-MSG-1');
    expect(ticket.title).toBe('[CRITICAL] bug — Budi Santoso');
  });

  it('puts the customer message and triage summary in the ticket body', async () => {
    const result = await adapter.send(payload);
    const ticket = result.response as NotionTicket;

    expect(ticket.body).toBe('[HIGH] tiket detail dari writer');
    expect(writer.lastInput).toMatchObject({
      channel: 'notion',
      payload: { messageText: 'Aplikasi force close saat klik bayar' },
    });
  });

  it('links the ticket through a reserved mock domain', async () => {
    const result = await adapter.send(payload);
    const ticket = result.response as NotionTicket;

    expect(ticket.url).toBe('https://notion.invalid/pages/notion-page-MSG-1');
  });
});
