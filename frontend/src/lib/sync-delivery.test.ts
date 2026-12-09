import { describe, expect, it } from 'vitest';
import type { IncidentSync } from './api/types';
import { describeSyncDelivery } from './sync-delivery';

function sync(overrides: Partial<IncidentSync>): IncidentSync {
  return {
    channel: 'notion',
    status: 'sent',
    attempts: 1,
    last_error: null,
    external_id: 'notion-page-MSG-1',
    response: null,
    ...overrides,
  };
}

describe('describeSyncDelivery', () => {
  it('shows the created Notion ticket', () => {
    expect(
      describeSyncDelivery(
        sync({
          response: { title: '[CRITICAL] bug — Budi Santoso', url: 'https://notion.invalid/p' },
        }),
      ),
    ).toEqual({ label: 'Tiket Notion', detail: '[CRITICAL] bug — Budi Santoso' });
  });

  it('shows the WhatsApp reply recipient and text', () => {
    expect(
      describeSyncDelivery(
        sync({
          channel: 'whatsapp',
          external_id: 'wa-message-MSG-1',
          response: { to: '+6281******890', text: 'Halo Budi, laporan diterima.' },
        }),
      ),
    ).toEqual({ label: 'Balasan ke +6281******890', detail: 'Halo Budi, laporan diterima.' });
  });

  it('returns null when no artifact was recorded yet', () => {
    expect(describeSyncDelivery(sync({ status: 'pending', external_id: null }))).toBeNull();
  });

  it('returns null when the stored response is incomplete', () => {
    expect(describeSyncDelivery(sync({ response: { url: 'https://notion.invalid/p' } }))).toBeNull();
    expect(
      describeSyncDelivery(sync({ channel: 'whatsapp', response: { text: 'Halo' } })),
    ).toBeNull();
  });
});
