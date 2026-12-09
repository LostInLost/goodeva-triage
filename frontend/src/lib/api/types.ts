export interface HealthResponse {
  status: 'ok' | 'degraded';
  db: 'up' | 'down';
  version: string;
  time: string;
}

export type TriageCategory = 'bug' | 'billing' | 'feature_request' | 'general_inquiry';
export type TriageSentiment = 'positive' | 'neutral' | 'negative';
export type TriageUrgency = 'low' | 'medium' | 'high' | 'critical';
export type MessageStatus = 'received' | 'processing' | 'triaged' | 'filtered' | 'failed';
export type SyncChannel = 'notion' | 'whatsapp';
export type SyncStatus = 'pending' | 'sending' | 'sent' | 'failed' | 'dead';

export interface DashboardMetrics {
  messages: Record<string, number>;
  triage: {
    byCategory: Record<string, number>;
    byUrgency: Record<string, number>;
  };
  sync: Record<string, number>;
  generatedAt: string;
}

export interface IncidentSync {
  channel: SyncChannel;
  status: SyncStatus;
  attempts: number;
  last_error: string | null;
  external_id: string | null;
  response: Record<string, unknown> | null;
  enqueued_at: string;
  sent_at: string | null;
  elapsed_seconds: number;
  retry_in_seconds: number | null;
}

export interface IncidentFilter {
  decision: 'triage' | 'skip';
  kind: string | null;
  confidence: number | null;
  model: string | null;
  error: string | null;
}

export interface Incident {
  id: string;
  message_id: string;
  customer_name: string;
  message_text: string;
  received_at: string;
  status: MessageStatus;
  triage: {
    category: TriageCategory;
    sentiment: TriageSentiment;
    urgency: TriageUrgency;
    summary: string;
    source: 'llm' | 'fallback' | 'manual';
  } | null;
  filter: IncidentFilter | null;
  syncs: IncidentSync[];
}

export interface IncidentFeed {
  items: Incident[];
  total: number;
  limit: number;
  offset: number;
}
