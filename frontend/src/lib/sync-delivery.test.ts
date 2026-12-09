import { describe, expect, it } from 'vitest';
import type { IncidentSync } from './api/types';
import { describeSyncDelivery, describeSyncTiming } from './sync-delivery';

function sync(overrides: Partial<IncidentSync>): IncidentSync {
  return {
    channel: 'notion',
    status: 'sent',
    attempts: 1,
    last_error: null,
    external_id: 'notion-page-MSG-1',
    response: null,
    enqueued_at: '2026-12-09T10:00:00.000Z',
    sent_at: '2026-12-09T10:00:03.000Z',
    elapsed_seconds: 3,
    retry_in_seconds: null,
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

describe('describeSyncTiming', () => {
  it('reports how long a delivered sync took', () => {
    expect(describeSyncTiming(sync({ elapsed_seconds: 3 }))).toBe('Selesai dalam 3 dtk');
  });

  it('reports less than a second instead of zero', () => {
    expect(describeSyncTiming(sync({ elapsed_seconds: 0 }))).toBe(
      'Selesai dalam kurang dari 1 dtk',
    );
  });

  it('counts down to the next retry for a failed sync', () => {
    expect(
      describeSyncTiming(sync({ status: 'failed', retry_in_seconds: 12 })),
    ).toBe('Gagal, coba lagi dalam 12 dtk');
  });

  it('describes pending, sending, and dead states', () => {
    expect(describeSyncTiming(sync({ status: 'pending', elapsed_seconds: 7 }))).toBe(
      'Menunggu 7 dtk',
    );
    expect(describeSyncTiming(sync({ status: 'sending' }))).toBe('Sedang mengirim…');
    expect(describeSyncTiming(sync({ status: 'dead' }))).toBe(
      'Gagal permanen, menunggu retry manual',
    );
  });
});
