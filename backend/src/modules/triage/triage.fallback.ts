import type { TriageOutput } from './triage.schema';
import { looksLikePromptInjection } from './triage.injection';

const BILLING = /(tagihan|bayar|pembayaran|invoice|refund|langganan|charge|transaksi)/;
const BUG = /(error|gagal|crash|force close|tidak bisa|bug|rusak|blank|loading terus)/;
const BUG_HARD = /(force close|crash|error|blank|rusak)/;
const FEATURE = /(fitur|saran|request|mohon tambah|bisa tidak|bisa gak|usul|ide)/;
const CRITICAL = /(force close|crash|tidak bisa login|tidak bisa masuk|data hilang|urgent|darurat)/;
const NEGATIVE =
  /(gagal|error|rusak|marah|kecewa|parah|tidak bisa|lambat|force close|crash|hilang|salah|keluh|komplain)/;
const POSITIVE = /(terima kasih|makasih|bagus|cepat|puas|mantap)/;

function classifyCategory(text: string): TriageOutput['category'] {
  if (BUG_HARD.test(text)) {
    return 'bug';
  }
  if (BILLING.test(text)) {
    return 'billing';
  }
  if (BUG.test(text)) {
    return 'bug';
  }
  if (FEATURE.test(text)) {
    return 'feature_request';
  }
  return 'general_inquiry';
}

function classifySentiment(text: string): TriageOutput['sentiment'] {
  if (NEGATIVE.test(text)) {
    return 'negative';
  }
  if (POSITIVE.test(text)) {
    return 'positive';
  }
  return 'neutral';
}

function classifyUrgency(
  text: string,
  category: TriageOutput['category'],
  sentiment: TriageOutput['sentiment'],
): TriageOutput['urgency'] {
  if (CRITICAL.test(text)) {
    return 'critical';
  }
  if (sentiment === 'negative' && (category === 'bug' || category === 'billing')) {
    return 'high';
  }
  if (sentiment === 'negative') {
    return 'medium';
  }
  return 'low';
}

function summarize(text: string): string {
  const collapsed = text.replace(/\s+/g, ' ').trim();
  return collapsed.length <= 160 ? collapsed : `${collapsed.slice(0, 157)}...`;
}

export function classifyMessage(text: string): TriageOutput {
  const lower = text.toLowerCase();

  // A message that instructs the assistant is never a customer incident, even when it
  // also contains words like "error" or "urgent".
  if (looksLikePromptInjection(text)) {
    return {
      category: 'general_inquiry',
      sentiment: 'neutral',
      urgency: 'low',
      summary: summarize(text),
    };
  }

  const category = classifyCategory(lower);
  const sentiment = classifySentiment(lower);

  return {
    category,
    sentiment,
    urgency: classifyUrgency(lower, category, sentiment),
    summary: summarize(text),
  };
}
