export type SyncChannel = 'notion' | 'whatsapp';

export interface SyncPayload {
  messageRowId: string;
  messageId: string;
  senderPhone: string;
  customerName: string;
  messageText: string;
  category: string;
  urgency: string;
  summary: string;
}

/** Artifact the Notion mock would have created. */
export type NotionTicket = {
  title: string;
  body: string;
  url: string;
};

/** Artifact the WhatsApp mock would have sent. */
export type WhatsappReply = {
  to: string;
  text: string;
};

export type SyncResponse = NotionTicket | WhatsappReply;

export interface SyncResult {
  externalId: string;
  response: SyncResponse;
}

export interface SyncAdapter {
  readonly channel: SyncChannel;
  send(payload: SyncPayload): Promise<SyncResult>;
}

export const SYNC_ADAPTERS = 'SYNC_ADAPTERS';
