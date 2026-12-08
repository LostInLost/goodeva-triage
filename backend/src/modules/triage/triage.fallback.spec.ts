import { describe, expect, it } from 'bun:test';
import { classifyMessage } from './triage.fallback';

describe('classifyMessage', () => {
  it('classifies a crash report as a critical bug', () => {
    const result = classifyMessage('Aplikasi force close setiap kali dibuka');

    expect(result).toMatchObject({ category: 'bug', urgency: 'critical' });
  });

  it('prefers bug when a crash happens during payment', () => {
    const result = classifyMessage('Aplikasi force close saat klik bayar');

    expect(result).toMatchObject({ category: 'bug', urgency: 'critical' });
  });

  it('classifies a billing complaint as high urgency', () => {
    const result = classifyMessage('Tagihan saya salah, saya diminta bayar dua kali');

    expect(result).toMatchObject({
      category: 'billing',
      sentiment: 'negative',
      urgency: 'high',
    });
  });

  it('classifies a feature request as low urgency', () => {
    const result = classifyMessage('Tolong tambahkan fitur dark mode ya');

    expect(result).toMatchObject({ category: 'feature_request', urgency: 'low' });
  });

  it('falls back to general inquiry for neutral messages', () => {
    const result = classifyMessage('Jam operasional layanan pelanggan jam berapa?');

    expect(result).toMatchObject({
      category: 'general_inquiry',
      sentiment: 'neutral',
      urgency: 'low',
    });
  });
});
