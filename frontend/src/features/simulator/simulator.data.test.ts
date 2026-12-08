import { describe, expect, it } from 'vitest';
import {
  buildSimulatedMessage,
  isValidPhone,
  MESSAGE_PRESETS,
  randomName,
  randomPhone,
} from './simulator.data';

describe('simulator data', () => {
  it('generates an E.164 phone number with an Indonesian prefix', () => {
    for (let index = 0; index < 20; index += 1) {
      const phone = randomPhone();
      expect(isValidPhone(phone)).toBe(true);
      expect(phone.startsWith('+628')).toBe(true);
    }
  });

  it('generates a non-empty customer name', () => {
    expect(randomName().trim().length).toBeGreaterThan(2);
  });

  it('builds a webhook payload with a UUID, UTC timestamp, and trimmed text', () => {
    const payload = buildSimulatedMessage({
      customerName: '  Budi Santoso ',
      senderPhone: ' +6281234567890 ',
      messageText: '  Aplikasi crash  ',
      now: new Date('2026-12-08T08:00:00Z'),
    });

    expect(payload.message_id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
    expect(payload.timestamp).toBe('2026-12-08T08:00:00.000Z');
    expect(payload).toMatchObject({
      customer_name: 'Budi Santoso',
      sender_phone: '+6281234567890',
      message_text: 'Aplikasi crash',
    });
  });

  it('ships presets that cover the triage categories', () => {
    expect(MESSAGE_PRESETS.length).toBeGreaterThanOrEqual(4);
  });
});
