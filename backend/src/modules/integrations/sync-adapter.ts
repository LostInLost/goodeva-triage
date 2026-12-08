export type SyncChannel = 'notion' | 'whatsapp';

export interface SyncPayload {
  messageRowId: string;
  messageId: string;
  senderPhone: string;
  customerName: string;
  category: string;
  urgency: string;
  summary: string;
}

export interface SyncResult {
  externalId: string;
}

export interface SyncAdapter {
  readonly channel: SyncChannel;
  send(payload: SyncPayload): Promise<SyncResult>;
}

export const SYNC_ADAPTERS = 'SYNC_ADAPTERS';

