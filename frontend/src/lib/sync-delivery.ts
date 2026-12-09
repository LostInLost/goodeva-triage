import type { IncidentSync } from './api/types';

export interface SyncDelivery {
  label: string;
  detail: string;
}

function readString(record: Record<string, unknown>, key: string): string | null {
  const value = record[key];
  return typeof value === 'string' && value.trim().length > 0 ? value : null;
}

/**
 * Describes the artifact the mock integration produced, so the dashboard can prove a
 * ticket or a customer reply actually exists.
 */
export function describeSyncDelivery(sync: IncidentSync): SyncDelivery | null {
  const response = sync.response;

  if (!response) {
    return null;
  }

  if (sync.channel === 'notion') {
    const title = readString(response, 'title');

    return title ? { label: 'Tiket Notion', detail: title } : null;
  }

  const to = readString(response, 'to');

  if (!to) {
    return null;
  }

  return {
    label: `Balasan ke ${to}`,
    detail: readString(response, 'text') ?? 'Tidak ada teks balasan.',
  };
}

function formatSeconds(seconds: number): string {
  const rounded = Math.max(0, Math.round(seconds));
  return rounded === 0 ? 'kurang dari 1 dtk' : `${rounded} dtk`;
}

/** Human-readable sync state that includes how long delivery took or is waiting. */
export function describeSyncTiming(sync: IncidentSync): string {
  if (sync.status === 'sent') {
    return `Selesai dalam ${formatSeconds(sync.elapsed_seconds)}`;
  }

  if (sync.status === 'failed') {
    return sync.retry_in_seconds === null
      ? 'Gagal, menunggu jadwal retry'
      : `Gagal, coba lagi dalam ${formatSeconds(sync.retry_in_seconds)}`;
  }

  if (sync.status === 'dead') {
    return 'Gagal permanen, menunggu retry manual';
  }

  if (sync.status === 'sending') {
    return 'Sedang mengirim…';
  }

  return `Menunggu ${formatSeconds(sync.elapsed_seconds)}`;
}
