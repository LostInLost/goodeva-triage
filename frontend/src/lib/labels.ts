import type {
  MessageStatus,
  SyncChannel,
  SyncStatus,
  TriageCategory,
  TriageSentiment,
  TriageUrgency,
} from './api/types';

export const CATEGORY_LABEL: Record<TriageCategory, string> = {
  bug: 'Bug',
  billing: 'Tagihan',
  feature_request: 'Fitur',
  general_inquiry: 'Umum',
};

export const URGENCY_LABEL: Record<TriageUrgency, string> = {
  low: 'Rendah',
  medium: 'Sedang',
  high: 'Tinggi',
  critical: 'Kritis',
};

export const SENTIMENT_LABEL: Record<TriageSentiment, string> = {
  positive: 'Positif',
  neutral: 'Netral',
  negative: 'Negatif',
};

export const STATUS_LABEL: Record<MessageStatus, string> = {
  received: 'Diterima',
  processing: 'Diproses',
  triaged: 'Sudah triase',
  filtered: 'Difilter',
  failed: 'Gagal',
};

export const SYNC_STATUS_LABEL: Record<SyncStatus, string> = {
  pending: 'Menunggu',
  sending: 'Mengirim',
  sent: 'Terkirim',
  failed: 'Gagal',
  dead: 'Gagal permanen',
};

export const SYNC_CHANNEL_LABEL: Record<SyncChannel, string> = {
  notion: 'Notion',
  whatsapp: 'WhatsApp',
};

export type FilterKind =
  | 'complaint'
  | 'question'
  | 'praise'
  | 'spam'
  | 'internal'
  | 'other';

export const FILTER_KIND_LABEL: Record<FilterKind, string> = {
  complaint: 'Keluhan',
  question: 'Pertanyaan',
  praise: 'Pujian',
  spam: 'Spam',
  internal: 'Internal',
  other: 'Lainnya',
};

export const SOURCE_LABEL: Record<string, string> = {
  llm: 'AI',
  fallback: 'Aturan',
  manual: 'Manual',
};

export function labelForFilterKind(kind: string | null): string {
  if (kind && kind in FILTER_KIND_LABEL) {
    return FILTER_KIND_LABEL[kind as FilterKind];
  }

  return 'Lainnya';
}

