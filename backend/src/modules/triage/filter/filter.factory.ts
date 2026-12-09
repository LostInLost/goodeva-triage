import { JevFilter } from './jev.filter';
import type { TriageFilter } from './filter-provider';

export interface FilterSettings {
  enabled: boolean;
  baseUrl: string;
  model: string;
  apiKey?: string;
  sessionId?: string;
  timeoutMs: number;
}

/**
 * Builds the optional pre-triage filter from configuration. Every path that cannot
 * produce a working filter returns null — disabled, or enabled without a key — so the
 * caller always falls back to triaging with the LLM.
 */
export function createTriageFilter(
  settings: FilterSettings,
  warn: (message: string) => void,
): TriageFilter | null {
  if (!settings.enabled) {
    return null;
  }

  const apiKey = settings.apiKey?.trim();

  if (!apiKey) {
    warn('JEV_ENABLED=true but JEV_API_KEY is empty; using the LLM without a filter');
    return null;
  }

  return new JevFilter({
    baseUrl: settings.baseUrl,
    model: settings.model,
    apiKey,
    sessionId: settings.sessionId,
    timeoutMs: settings.timeoutMs,
  });
}
