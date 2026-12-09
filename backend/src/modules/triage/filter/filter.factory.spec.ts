import { describe, expect, it } from 'bun:test';
import { createTriageFilter, type FilterSettings } from './filter.factory';
import { JevFilter } from './jev.filter';

const baseSettings: FilterSettings = {
  enabled: true,
  baseUrl: 'https://example.test/systemone',
  model: 'jev-1.14',
  apiKey: 'test-key',
  sessionId: '00000000-0000-4000-8000-000000000000',
  timeoutMs: 1000,
};

function collectWarnings(): { warn: (message: string) => void; messages: string[] } {
  const messages: string[] = [];
  return { warn: (message: string) => messages.push(message), messages };
}

describe('createTriageFilter', () => {
  it('returns null when the filter is disabled', () => {
    const warnings = collectWarnings();

    const filter = createTriageFilter(
      { ...baseSettings, enabled: false },
      warnings.warn,
    );

    expect(filter).toBeNull();
    expect(warnings.messages).toEqual([]);
  });

  it('returns null and warns when enabled without a key', () => {
    const warnings = collectWarnings();

    const filter = createTriageFilter(
      { ...baseSettings, apiKey: undefined },
      warnings.warn,
    );

    expect(filter).toBeNull();
    expect(warnings.messages).toHaveLength(1);
    expect(warnings.messages[0]).toContain('JEV_API_KEY is empty');
  });

  it('treats a blank key as missing', () => {
    const warnings = collectWarnings();

    const filter = createTriageFilter({ ...baseSettings, apiKey: '   ' }, warnings.warn);

    expect(filter).toBeNull();
    expect(warnings.messages).toHaveLength(1);
  });

  it('builds a Jev filter when enabled with a key', () => {
    const warnings = collectWarnings();

    const filter = createTriageFilter(baseSettings, warnings.warn);

    expect(filter).toBeInstanceOf(JevFilter);
    expect(filter?.name).toBe('jev');
    expect(warnings.messages).toEqual([]);
  });
});
