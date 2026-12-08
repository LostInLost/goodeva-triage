import { describe, expect, it } from 'bun:test';
import { parseTriageOutput } from './triage.parser';
import type { TriageOutput } from './triage.schema';

const valid: TriageOutput = {
  category: 'bug',
  sentiment: 'negative',
  urgency: 'high',
  summary: 'Customer cannot complete checkout',
};

describe('parseTriageOutput', () => {
  it('parses a plain JSON response', () => {
    const result = parseTriageOutput(JSON.stringify(valid));

    expect(result).toEqual({ success: true, data: valid });
  });

  it('strips a markdown code fence', () => {
    const result = parseTriageOutput(`\`\`\`json\n${JSON.stringify(valid)}\n\`\`\``);

    expect(result.success).toBe(true);
  });

  it('rejects an unknown enum value', () => {
    const result = parseTriageOutput(JSON.stringify({ ...valid, category: 'other' }));

    expect(result.success).toBe(false);
  });

  it('rejects a missing summary', () => {
    const { summary: _summary, ...withoutSummary } = valid;
    const result = parseTriageOutput(JSON.stringify(withoutSummary));

    expect(result.success).toBe(false);
  });

  it('rejects garbage that is not JSON', () => {
    const result = parseTriageOutput('the model refused to answer');

    expect(result.success).toBe(false);
  });
});
