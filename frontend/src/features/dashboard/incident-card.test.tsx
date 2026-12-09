import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Incident } from '@/lib/api/types';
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
});
