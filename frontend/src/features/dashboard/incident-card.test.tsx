import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Incident, IncidentSync } from '@/lib/api/types';
import { IncidentCard } from './incident-card';

const BASE_PROPS = {
  index: 0,
  overriding: false,
  retrying: false,
  requeuing: false,
  onOverride: vi.fn(),
  onRetry: vi.fn(),
  onRequeue: vi.fn(),
};

const TRIAGE: NonNullable<Incident['triage']> = {
  category: 'bug',
  sentiment: 'negative',
  urgency: 'high',
  summary: 'Fitur laporan error',
  source: 'llm',
};

function buildIncident(overrides: Partial<Incident> = {}): Incident {
  return {
    id: 'row-1',
    message_id: 'MSG-1',
    customer_name: 'Rina Hakim',
    message_text: 'Fitur Laporan Error, segera perbaiki',
    received_at: '2026-12-09T06:20:00Z',
    status: 'received',
    triage: null,
    filter: null,
    syncs: [],
    ...overrides,
  };
}

function buildSync(overrides: Partial<IncidentSync> = {}): IncidentSync {
  return {
    channel: 'notion',
    status: 'sent',
    attempts: 1,
    last_error: null,
    external_id: 'notion-page-1',
    response: { title: '[HIGH] bug — Rina Hakim', body: 'Isi tiket', url: 'https://notion.invalid/1' },
    enqueued_at: '2026-12-09T10:00:00.000Z',
    sent_at: '2026-12-09T10:00:03.000Z',
    elapsed_seconds: 3,
    retry_in_seconds: null,
    ...overrides,
  };
}

describe('IncidentCard category select', () => {
  it('follows the triage category when the card mounted before triage finished', () => {
    const { rerender } = render(
      <IncidentCard {...BASE_PROPS} incident={buildIncident()} />,
    );

    expect(screen.getByText('Belum ada hasil triase.')).toBeInTheDocument();

    rerender(
      <IncidentCard
        {...BASE_PROPS}
        incident={buildIncident({ status: 'triaged', triage: TRIAGE })}
      />,
    );

    expect(screen.getByLabelText('Kategori')).toHaveValue('bug');
    expect(screen.queryByRole('button', { name: 'Simpan kategori' })).toBeNull();
    expect(screen.getByText('Kategori sesuai.')).toBeInTheDocument();
  });

  it('keeps an explicit operator choice until it is saved', () => {
    const onOverride = vi.fn();

    render(
      <IncidentCard
        {...BASE_PROPS}
        incident={buildIncident({ status: 'triaged', triage: TRIAGE })}
        onOverride={onOverride}
      />,
    );

    fireEvent.change(screen.getByLabelText('Kategori'), {
      target: { value: 'billing' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan kategori' }));

    expect(screen.getByLabelText('Kategori')).toHaveValue('billing');
    expect(onOverride).toHaveBeenCalledWith('row-1', 'billing');
  });

  it('shows the sync delay and a detail dialog with the full Notion payload', async () => {
    const body = 'Keluhan lengkap pelanggan.\n\nRingkasan triase: fitur laporan error';

    render(
      <IncidentCard
        {...BASE_PROPS}
        incident={buildIncident({
          status: 'triaged',
          triage: TRIAGE,
          syncs: [
            buildSync({
              response: { title: '[HIGH] bug — Rina Hakim', body, url: 'https://notion.invalid/1' },
            }),
          ],
        })}
      />,
    );

    expect(screen.getByText(/Selesai dalam 3 dtk/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Lihat detail Notion' }));

    const dialog = await screen.findByRole('dialog');
    expect(dialog.textContent).toContain('Detail sinkronisasi Notion');
    expect(dialog.textContent).toContain('Selesai dalam 3 dtk');
    expect(dialog.textContent).toContain('[HIGH] bug — Rina Hakim');
    expect(dialog.textContent).toContain(body);

    fireEvent.click(within(dialog).getByRole('button', { name: 'Tutup detail' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('shows the WhatsApp recipient and full reply in the detail dialog', async () => {
    const reply = 'Halo Rina Hakim, laporan Anda dengan prioritas tinggi sudah kami terima.';

    render(
      <IncidentCard
        {...BASE_PROPS}
        incident={buildIncident({
          status: 'triaged',
          triage: TRIAGE,
          syncs: [
            buildSync({
              channel: 'whatsapp',
              external_id: 'wa-message-1',
              response: { to: '+6281******890', text: reply },
            }),
          ],
        })}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Lihat detail WhatsApp' }));

    const dialog = await screen.findByRole('dialog');
    expect(dialog.textContent).toContain('+6281******890');
    expect(dialog.textContent).toContain(reply);
  });
});

describe('IncidentCard filter gate', () => {
  it('shows the filter kind and the triage probability for a skipped message', () => {
    render(
      <IncidentCard
        {...BASE_PROPS}
        incident={buildIncident({
          status: 'filtered',
          filter: {
            decision: 'skip',
            kind: 'spam',
            confidence: 0.12,
            model: 'jev-1.14',
            error: null,
          },
        })}
      />,
    );

    expect(screen.getByText('difilter: Spam')).toBeInTheDocument();
    expect(screen.getByText(/peluang perlu triase 12%/)).toBeInTheDocument();
    expect(screen.getByText(/jev-1\.14/)).toBeInTheDocument();
    expect(
      screen.getByText(/Pesan ini tidak dianalisis LLM karena difilter Jev/),
    ).toBeInTheDocument();
  });
});
