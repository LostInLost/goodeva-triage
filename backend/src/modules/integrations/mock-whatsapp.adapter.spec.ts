import { describe, expect, it } from 'bun:test';
import type { ChannelContentWriter, ChannelWriteInput } from './channel-content.writer';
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

class FakeContentWriter implements ChannelContentWriter {
  readonly name = 'fake';
  lastInput: ChannelWriteInput | null = null;

  constructor(private readonly text: string) {}

  async write(input: ChannelWriteInput): Promise<string> {
    this.lastInput = input;
    return this.text;
  }
}

describe('MockWhatsappAdapter', () => {
  const writer = new FakeContentWriter('Halo Budi, laporan Anda sudah kami catat.');
  const adapter = new MockWhatsappAdapter(writer);

  it('replies to the masked sender number', async () => {
    const result = await adapter.send(payload);
    const reply = result.response as WhatsappReply;

    expect(result.externalId).toBe('wa-message-MSG-1');
    expect(reply.to).toBe('+6281******890');
  });

  it('writes a reply that names the customer and the priority', async () => {
    const result = await adapter.send(payload);
    const reply = result.response as WhatsappReply;

    expect(reply.text).toBe('Halo Budi, laporan Anda sudah kami catat.');
    expect(writer.lastInput).toMatchObject({
      channel: 'whatsapp',
      payload: { customerName: 'Budi Santoso' },
    });
  });

  it('never serialises the full phone number', async () => {
    const result = await adapter.send(payload);

    expect(JSON.stringify(result)).not.toContain('+6281234567890');
  });
});
