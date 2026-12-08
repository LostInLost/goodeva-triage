import { describe, expect, it } from 'vitest';
import { buildIncidentQuery } from './dashboard';

describe('buildIncidentQuery', () => {
  it('omits empty filters and always sets the limit', () => {
    expect(buildIncidentQuery({ category: '', urgency: '', status: '' })).toBe('limit=20');
  });

  it('includes the selected filters', () => {
    expect(buildIncidentQuery({ category: 'bug', urgency: 'high', status: 'triaged' })).toBe(
      'category=bug&urgency=high&status=triaged&limit=20',
    );
  });
});

