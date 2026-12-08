import { getJson, sendJson } from './client';
import type {
  DashboardMetrics,
  IncidentFeed,
  MessageStatus,
  SyncChannel,
  TriageCategory,
  TriageUrgency,
} from './types';

export interface IncidentFilters {
  category?: TriageCategory | '';
  urgency?: TriageUrgency | '';
  status?: MessageStatus | '';
  limit?: number;
  offset?: number;
}

export function buildIncidentQuery(filters: IncidentFilters): string {
  const params = new URLSearchParams();

  if (filters.category) {
    params.set('category', filters.category);
  }
  if (filters.urgency) {
    params.set('urgency', filters.urgency);
  }
  if (filters.status) {
    params.set('status', filters.status);
  }

  params.set('limit', String(filters.limit ?? 20));

  if (filters.offset) {
    params.set('offset', String(filters.offset));
  }

  return params.toString();
}

export function fetchMetrics(): Promise<DashboardMetrics> {
  return getJson<DashboardMetrics>('/api/dashboard/metrics');
}

export function fetchIncidents(filters: IncidentFilters): Promise<IncidentFeed> {
  return getJson<IncidentFeed>(`/api/dashboard/incidents?${buildIncidentQuery(filters)}`);
}

export interface OverrideTriageResponse {
  id: string;
  message_id: string;
  category: TriageCategory;
  sentiment: string;
  urgency: string;
  summary: string;
  source: 'llm' | 'fallback' | 'manual';
}

export function overrideTriage(
  messageRowId: string,
  category: TriageCategory,
): Promise<OverrideTriageResponse> {
  return sendJson<OverrideTriageResponse>(
    `/api/dashboard/incidents/${messageRowId}/triage`,
    'PATCH',
    { category },
  );
}

export interface RetrySyncResponse {
  id: string;
  channel: SyncChannel;
  status: string;
  attempts: number;
}

export function retrySync(messageRowId: string, channel: SyncChannel): Promise<RetrySyncResponse> {
  return sendJson<RetrySyncResponse>(
    `/api/dashboard/incidents/${messageRowId}/syncs/${channel}/retry`,
    'POST',
  );
}

export interface RequeueTriageResponse {
  id: string;
  status: string;
}

export function requeueTriage(messageRowId: string): Promise<RequeueTriageResponse> {
  return sendJson<RequeueTriageResponse>(
    `/api/dashboard/incidents/${messageRowId}/triage`,
    'POST',
  );
}
