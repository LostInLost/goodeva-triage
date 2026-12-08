import { describe, expect, it } from 'bun:test';
import { incomingMessageSchema } from './ingestion.schema';

const validPayload = {
  message_id: 'MSG-2026-001',
  sender_phone: '+6281234567890',
  customer_name: 'Budi Santoso',
  message_text: 'Aplikasi selalu force close saat saya klik tombol bayar!',
  timestamp: '2026-11-30T10:00:00Z',
};

describe('incomingMessageSchema', () => {
  it('accepts a valid payload', () => {
    const result = incomingMessageSchema.safeParse(validPayload);

    expect(result.success).toBe(true);
  });

  it('rejects a phone number that is not E.164', () => {
    const result = incomingMessageSchema.safeParse({
      ...validPayload,
      sender_phone: '081234567890',
    });

    expect(result.success).toBe(false);
  });

  it('rejects a timestamp without a UTC designator', () => {
    const result = incomingMessageSchema.safeParse({
      ...validPayload,
      timestamp: '2026-11-30 10:00:00',
    });

    expect(result.success).toBe(false);
  });

  it('rejects a payload missing message_text', () => {
    const { message_text: _messageText, ...withoutText } = validPayload;
    const result = incomingMessageSchema.safeParse(withoutText);

    expect(result.success).toBe(false);
  });
});

