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
